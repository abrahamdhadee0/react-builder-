#!/bin/bash
# Mirrors k8s/stateful/pgvector.yaml: one database + user per service.
set -e
for svc in account workspace intelligence; do
  up=$(echo "$svc" | tr a-z A-Z)
  pw_var="${up}_DB_PASSWORD"
  pw="${!pw_var}"
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" <<-SQL
    CREATE DATABASE ${svc}_db;
    CREATE USER ${svc}_user WITH PASSWORD '${pw}';
    GRANT ALL PRIVILEGES ON DATABASE ${svc}_db TO ${svc}_user;
SQL
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "${svc}_db" <<-SQL
    GRANT ALL ON SCHEMA public TO ${svc}_user;
    CREATE EXTENSION IF NOT EXISTS vector;
SQL
done
