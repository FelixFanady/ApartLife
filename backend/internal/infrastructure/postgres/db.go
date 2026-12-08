package postgres

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"sort"
	"strconv"
	"strings"

	"residence-operations/api/internal/domain"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

type querier interface {
	Exec(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error)
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

type txKey struct{}

type DB struct {
	pool *pgxpool.Pool
}

func NewDB(ctx context.Context, url string) (*DB, error) {
	cfg, err := pgxpool.ParseConfig(url)
	if err != nil {
		return nil, fmt.Errorf("parse postgres url: %w", err)
	}

	cfg.ConnConfig.DefaultQueryExecMode = pgx.QueryExecModeExec

	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		return nil, fmt.Errorf("connect postgres: %w", err)
	}
	if err := pool.Ping(ctx); err != nil {
		pool.Close()
		return nil, fmt.Errorf("ping postgres: %w", err)
	}
	return &DB{pool: pool}, nil
}

func (d *DB) Close() { d.pool.Close() }

func (d *DB) q(ctx context.Context) querier {
	if tx, ok := ctx.Value(txKey{}).(pgx.Tx); ok {
		return tx
	}
	return d.pool
}

func (d *DB) WithinTx(ctx context.Context, fn func(ctx context.Context) error) error {
	if _, ok := ctx.Value(txKey{}).(pgx.Tx); ok {
		return fn(ctx)
	}
	tx, err := d.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if err := fn(context.WithValue(ctx, txKey{}, tx)); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func mapErr(err error, entity string) error {
	if err == nil {
		return nil
	}
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.NotFound(entity)
	}
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		switch pgErr.Code {
		case "23505", "23P01":
			return domain.Conflict("%s already exists or conflicts with an existing record", entity)
		case "23503":
			return domain.Invalid("a referenced record for %s does not exist or is still in use", entity)
		case "23502", "23514", "22P02", "22001", "22003":
			return domain.Invalid("invalid value for %s: %s", entity, pgErr.Message)
		}
	}
	return err
}

func requireAffected(tag pgconn.CommandTag, entity string) error {
	if tag.RowsAffected() == 0 {
		return domain.NotFound(entity)
	}
	return nil
}

type where struct {
	conds []string
	args  []any
}

func (w *where) add(cond string, args ...any) {
	for _, v := range args {
		w.args = append(w.args, v)
		cond = strings.Replace(cond, "?", "$"+strconv.Itoa(len(w.args)), 1)
	}
	w.conds = append(w.conds, cond)
}

func (d *DB) lockIDGen(ctx context.Context, key string) {
	if _, ok := ctx.Value(txKey{}).(pgx.Tx); ok {
		_, _ = d.q(ctx).Exec(ctx, `SELECT pg_advisory_xact_lock(hashtext($1))`, key)
	}
}

func (w *where) addRaw(cond string) { w.conds = append(w.conds, cond) }

func (w *where) clause() string {
	if len(w.conds) == 0 {
		return ""
	}
	return " WHERE " + strings.Join(w.conds, " AND ")
}

func like(s string) string { return "%" + s + "%" }

func (w *where) limitOffset(p domain.PageRequest) string {
	n := len(w.args)
	return " LIMIT $" + strconv.Itoa(n+1) + " OFFSET $" + strconv.Itoa(n+2)
}

func listPage[T any](ctx context.Context, d *DB, countSQL, selectSQL, orderBy string, w *where, p domain.PageRequest, scan func(pgx.Rows) (T, error)) (domain.Page[T], error) {
	p = p.Normalize()
	page := domain.Page[T]{Items: []T{}, Limit: p.Limit, Offset: p.Offset}

	if err := d.q(ctx).QueryRow(ctx, countSQL+w.clause(), w.args...).Scan(&page.Total); err != nil {
		return page, err
	}
	args := append(append([]any{}, w.args...), p.Limit, p.Offset)
	rows, err := d.q(ctx).Query(ctx, selectSQL+w.clause()+" ORDER BY "+orderBy+w.limitOffset(p), args...)
	if err != nil {
		return page, err
	}
	defer rows.Close()
	for rows.Next() {
		item, err := scan(rows)
		if err != nil {
			return page, err
		}
		page.Items = append(page.Items, item)
	}
	return page, rows.Err()
}

func Migrate(ctx context.Context, d *DB, fsys fs.FS) ([]string, error) {
	if _, err := d.pool.Exec(ctx, `CREATE TABLE IF NOT EXISTS schema_migrations (
		version TEXT PRIMARY KEY,
		applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`); err != nil {
		return nil, err
	}

	rows, err := d.pool.Query(ctx, `SELECT version FROM schema_migrations`)
	if err != nil {
		return nil, err
	}
	applied := map[string]bool{}
	for rows.Next() {
		var v string
		if err := rows.Scan(&v); err != nil {
			rows.Close()
			return nil, err
		}
		applied[v] = true
	}
	rows.Close()

	files, err := fs.Glob(fsys, "*.sql")
	if err != nil {
		return nil, err
	}
	sort.Strings(files)

	var done []string
	for _, name := range files {
		if applied[name] {
			continue
		}
		body, err := fs.ReadFile(fsys, name)
		if err != nil {
			return done, err
		}
		err = d.WithinTx(ctx, func(ctx context.Context) error {
			if _, err := d.q(ctx).Exec(ctx, string(body)); err != nil {
				return err
			}
			_, err := d.q(ctx).Exec(ctx, `INSERT INTO schema_migrations (version) VALUES ($1)`, name)
			return err
		})
		if err != nil {
			return done, fmt.Errorf("migration %s: %w", name, err)
		}
		done = append(done, name)
	}
	return done, nil
}
