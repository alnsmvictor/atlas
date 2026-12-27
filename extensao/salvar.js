// readOpenPage vem de frontend/src/app/features/shopping/utils/save-button.ts (npm run extensao).
importScripts("ler-pagina.js");

const [ATLAS] = chrome.runtime.getManifest().host_permissions.map((address) => address.replace("/*", ""));

chrome.action.onClicked.addListener(async (tab) => {
  if (tab.url?.startsWith(`${ATLAS}/`)) return;

  try {
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readOpenPage });
    await openAtlas(`${ATLAS}/salvar#${encodeURIComponent(JSON.stringify(result))}`, tab);
  } catch {
    // Páginas do próprio navegador não podem ser lidas.
    await chrome.action.setBadgeText({ tabId: tab.id, text: "!" });
    await chrome.action.setTitle({ tabId: tab.id, title: "Não dá para ler esta página. Abra o anúncio na loja." });
  }
});

/** Usa a aba do Atlas que já está aberta, a última em que a pessoa mexeu. Sem nenhuma, abre ao lado da loja. */
async function openAtlas(url, from) {
  const tabs = await chrome.tabs.query({ url: `${ATLAS}/*` });
  const isPrivate = (tab) => tab.incognito === from.incognito;
  const [open] = tabs.filter(isPrivate).sort((one, other) => (other.lastAccessed ?? 0) - (one.lastAccessed ?? 0));

  if (!open) return chrome.tabs.create({ url, index: from.index + 1, windowId: from.windowId });

  await chrome.tabs.update(open.id, { url, active: true });
  await chrome.windows.update(open.windowId, { focused: true });
}
