// What is remembered between visits. Unknown or broken saves fall back to defaults, field by field.
const KEY = 'earth-to-go.v1';
const FRESH = () => ({ stars: {}, best: {}, solo: {}, clean: {}, saucer: 'hubcap', town: 'valley', mode: 'rush', hunger: 'auto', sound: true, music: true, shake: true, half: false, runs: 0, tips: {} });
export function load() { const s = FRESH(); try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && typeof o === 'object') for (const k of Object.keys(s)) if (typeof o[k] === typeof s[k] && o[k] !== null) s[k] = o[k]; } catch { /* no storage: play without saving */ } return s; }
export function store(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* same */ } }
export const starsOf = (s, town) => (Array.isArray(s.stars[town]) ? s.stars[town].filter(Boolean).length : 0);
export const allStars = (s) => Object.keys(s.stars).reduce((n, t) => n + starsOf(s, t), 0);
