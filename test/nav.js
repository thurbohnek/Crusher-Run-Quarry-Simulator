// The office has five tabs; the rest are pages under More. openTab(page, id) goes to either, as a player does.
// hasTab(page, id): whether he can get there now (leaves him where he was, or under More)
const TABS = ['overview', 'orders', 'workshop', 'equipment', 'more'];
async function openTab(p, id) {
  if (TABS.includes(id)) { await p.click(`#tabsBar [data-t="${id}"]`); return; }
  await p.click('#tabsBar [data-t="more"]'); await p.click(`#tabBody [data-go2="${id}"]`);
}
async function hasTab(p, id) {
  if (TABS.includes(id)) return !!await p.$(`#tabsBar [data-t="${id}"]`);
  await p.click('#tabsBar [data-t="more"]'); return !!await p.$(`#tabBody [data-go2="${id}"]`);
}
module.exports = { openTab, hasTab, TABS };
