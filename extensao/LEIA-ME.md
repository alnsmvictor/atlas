# Salvar no Atlas

Extensão para Chrome, Edge, Brave e Opera. Lê a foto, o nome e o preço do produto aberto e leva para a lista de compras.

## Instalar

1. Abra `chrome://extensions` e ligue o **Modo do desenvolvedor**.
2. Clique em **Carregar sem compactação** e escolha esta pasta.
3. No ícone de quebra-cabeça da barra, fixe **Salvar no Atlas**.

## Mudar

- A leitura fica em `frontend/src/app/features/shopping/utils/save-button.ts`. Depois de mudar, rode `npm run extensao` em `frontend` e clique em recarregar em `chrome://extensions`.
- O endereço do Atlas fica em `host_permissions`, no `manifest.json`.
