-- Se você já rodou uma versão anterior deste arquivo, execute antes:
--   drop schema gerador cascade;  delete from bloqueio;
create schema gerador;
create table gerador.midias(id text primary key, pdq text not null, trustmark text not null, manifesto text not null);
create table gerador.autoria(midia text references gerador.midias, usuario int); -- sem índice por usuário
create trigger midias_fixas before update or delete on gerador.midias for each row execute function imutavel();
