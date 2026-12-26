#!/usr/bin/env bash
# Cria um certificado de TESTE para o C2PA e imprime as duas variáveis de ambiente. Use no Git Bash, Linux ou Mac.
set -e
export MSYS2_ARG_CONV_EXCL='*'
d=$(mktemp -d); cd "$d"
curva="-newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes"
openssl req -x509 $curva -keyout ca.key -out ca.pem -days 825 -subj "/O=Gamma/CN=Gamma CA Teste" \
  -addext "keyUsage=critical,keyCertSign,cRLSign" 2>/dev/null
openssl req $curva -keyout chave.pem -out pedido.csr -subj "/O=Gamma/CN=Gerador Gamma" 2>/dev/null
printf 'basicConstraints=CA:FALSE\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=emailProtection\nsubjectKeyIdentifier=hash\nauthorityKeyIdentifier=keyid\n' > ext
openssl x509 -req -in pedido.csr -CA ca.pem -CAkey ca.key -CAcreateserial -out folha.pem -days 825 -extfile ext 2>/dev/null
echo "C2PA_CERT=$(cat folha.pem ca.pem | base64 | tr -d '\r\n')"
echo "C2PA_KEY=$(base64 < chave.pem | tr -d '\r\n')"
cd - >/dev/null; rm -rf "$d"
