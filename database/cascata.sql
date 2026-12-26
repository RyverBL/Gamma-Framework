-- Rode depois de schema.sql e gerador.sql
create extension if not exists vector;
create table gerador.indice(id serial primary key, tipo text not null check(tipo in ('gerada','bloqueada')), ref text not null,
  pdq bit(256), emb vector(512), pontos bytea, descritores bytea);
create index on gerador.indice using hnsw (pdq bit_hamming_ops);
create index on gerador.indice using hnsw (emb vector_cosine_ops);
create index on gerador.midias (trustmark);
-- registros antigos entram só com o PDQ (não há imagem para calcular SSCD e ORB)
insert into gerador.indice(tipo,ref,pdq) select 'gerada', id, ('x'||pdq)::bit(256) from gerador.midias where length(pdq)=64;
insert into gerador.indice(tipo,ref,pdq) select 'bloqueada', phash, ('x'||phash)::bit(256) from bloqueio where length(phash)=64;
