-- arquivo bruto dos posts, apagado junto com o post
create table originais(post int primary key references posts on delete cascade, arquivo text not null);
