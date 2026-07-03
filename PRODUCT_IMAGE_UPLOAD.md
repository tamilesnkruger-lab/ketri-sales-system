# Upload de imagens de produtos

Bucket: `product-images`.

Estrutura no Supabase Storage:

- `CODIGO/hero.webp`
- `CODIGO/thumb.webp`
- `CODIGO/gallery-1.webp`
- `CODIGO/gallery-2.webp`
- `CODIGO/gallery-3.webp`

O código do produto é normalizado em maiúsculas e caracteres inválidos são trocados por hífen.

## Configuração no Supabase

Execute `supabase/storage-policies.sql` no SQL Editor do Supabase. O arquivo:

- adiciona os campos `hero_image`, `thumbnail` e `gallery_images` em `public.products` se ainda não existirem;
- cria/atualiza o bucket público `product-images`;
- limita uploads a JPG, PNG e WebP com até 5 MB;
- libera leitura pública das imagens;
- permite insert/update/delete no Storage somente para usuários Admin autenticados, usando `public.current_user_role()`.

## Trocar foto principal

Na Biblioteca de Produtos, entre como Admin, abra `Editar Produto`, selecione uma imagem em `Nova foto principal` e clique em `Enviar nova foto principal`. Depois salve o produto. O sistema converte a imagem para WebP, envia para `CODIGO/hero.webp`, gera `CODIGO/thumb.webp` e salva as URLs públicas no produto.

## Adicionar imagens de galeria

No mesmo formulário, use os slots `gallery-1`, `gallery-2` e `gallery-3`. Cada slot substitui o arquivo correspondente no bucket e salva a URL pública em `gallery_images`.

## Fallback

`getProductMedia(product)` resolve as imagens nesta ordem:

1. URLs salvas no produto, incluindo Supabase Storage;
2. caminhos manuais locais salvos no produto;
3. manifesto/arquivos antigos em `public/products/CODIGO/`;
4. placeholder oficial.

As imagens antigas em `public/products` não são removidas.
