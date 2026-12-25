'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* stations.js — the list of machines a player can own and run himself, besides the jaw. The contract is in docs/STATIONS.md */
const Stations = (() => {
  const all = [];
  return { all, add(d) { if (all.some(x => x.id === d.id)) throw new Error('station twice: ' + d.id); all.push(d); }, get: (id) => all.find(x => x.id === id) || null, owned: (s) => all.filter(d => d.owned(s)) };
})();
