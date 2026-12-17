-- Optional Production Migration: Enable pgvector on Supabase PostgreSQL
-- Run this in Supabase SQL Editor to store persistent dish embeddings for RAG

CREATE EXTENSION IF NOT EXISTS vector;

ALTER TABLE monan
ADD COLUMN IF NOT EXISTS embedding vector(768);

CREATE INDEX IF NOT EXISTS idx_monan_embedding
ON monan
USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 50);

CREATE OR REPLACE FUNCTION match_dishes(
  query_embedding vector(768),
  match_threshold float DEFAULT 0.45,
  match_count int DEFAULT 8
)
RETURNS TABLE (
  ma_mon int,
  ten_mon varchar,
  gia numeric,
  trang_thai varchar,
  mo_ta text,
  similarity float
)
LANGUAGE sql STABLE
AS $$
  SELECT
    monan.ma_mon,
    monan.ten_mon,
    monan.gia,
    monan.trang_thai,
    monan.mo_ta,
    1 - (monan.embedding <=> query_embedding) AS similarity
  FROM monan
  WHERE monan.embedding IS NOT NULL
    AND 1 - (monan.embedding <=> query_embedding) > match_threshold
  ORDER BY monan.embedding <=> query_embedding
  LIMIT match_count;
$$;
