-- Rode uma vez no SQL Editor do Neon
create table usuarios(id serial primary key, nome text unique not null, senha text not null, moderador boolean not null default false);
create table seguindo(seguidor int references usuarios, seguido int references usuarios, primary key(seguidor,seguido));
create table posts(id serial primary key, autor int not null references usuarios, texto text not null check(length(texto)<=280),
  img text, ia boolean not null, risco text not null, retido boolean not null, denunciado boolean not null,
  resposta_a int references posts on delete set null, criado timestamptz not null default now());
create table reacoes(post int references posts on delete cascade, usuario int references usuarios, tipo text check(tipo in('like','rep')), primary key(post,usuario,tipo));
create table log(n serial primary key, dados text not null, elo text not null);
create table bloqueio(phash text primary key);
create table cofre(sha256 text primary key, arquivo text not null, quando timestamptz default now());
create function imutavel() returns trigger language plpgsql as $$ begin raise exception 'registro imutável'; end $$;
create trigger log_fixo before update or delete on log for each row execute function imutavel();
create trigger cofre_fixo before update or delete on cofre for each row execute function imutavel();
