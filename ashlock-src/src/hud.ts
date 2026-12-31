// Ashlock — HUD, menus, subtitles, quest tracker, boss bar. DOM + CSS, fully localised.
import { t, lang, setLang, Lang } from './i18n';
import { NOTES } from './magic';

const NOTE_GLYPHS = ['✦', '🔥', '🌀', '🛡'];

// Original Hollowmere "Resonance" crest — a silver tuning fork over a petrol shield,
// three ascending notes between sound-wave arcs. 100% original symbol.
const CREST = `<svg viewBox="0 0 64 74" width="52" height="60" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M32 2 L58 10 V40 C58 56 46 66 32 72 C18 66 6 56 6 40 V10 Z" fill="#153b42" stroke="#9fe0ff" stroke-width="2" opacity="0.95"/>
  <path d="M32 6 L54 13 V39 C54 52 44 61 32 66 C20 61 10 52 10 39 V13 Z" fill="#1f565f" opacity="0.6"/>
  <g stroke="#dfe7f0" stroke-width="3.2" stroke-linecap="round">
    <path d="M24 50 V30"/><path d="M40 50 V30"/><path d="M24 50 H40"/><path d="M32 50 V60"/>
  </g>
  <g stroke="#7fd0ff" stroke-width="2" fill="none" opacity="0.85">
    <path d="M18 26 C14 20 14 14 18 9"/><path d="M46 26 C50 20 50 14 46 9"/>
  </g>
  <circle cx="32" cy="22" r="3.1" fill="#f0c33a"/>
  <circle cx="26" cy="15" r="2.4" fill="#9fe0ff"/>
  <circle cx="38" cy="15" r="2.4" fill="#ff8a5a"/>
</svg>`;

export interface Settings { lang: Lang; quality: 'low' | 'medium' | 'high'; music: number; sfx: number; subs: boolean; }

export class HUD {
  root: HTMLElement;
  settings: Settings;
  onStart?: () => void;
  onContinue?: () => void;
  onResume?: () => void;
  onRestart?: () => void;
  onSettingsChange?: (s: Settings) => void;
  onPickNote?: (i: number) => void;
  private subTimer = 0;
  private subEl!: HTMLElement;
  private toastTimer = 0;

  constructor(settings: Settings) {
    this.settings = settings;
    this.root = document.getElementById('app')!;
    this.build();
  }

  private build() {
    const d = document.createElement('div');
    d.innerHTML = `
    <div class="vignette"></div>
    <div id="dmgflash"></div>
    <div id="chordflash"></div>

    <div id="hud" class="hidden">
      <div class="tip" id="tip"></div>
      <div class="fps" id="fps"></div>
      <div class="hud-bl">
        <div class="bar2"><i class="hpf" id="hpf" style="width:100%"></i><div class="cap"><span id="hplbl">Health</span><span id="hpnum">100</span></div></div>
        <div class="bar2"><i class="resf" id="resf" style="width:100%"></i><div class="cap"><span id="reslbl">Resonance</span><span id="resnum">100</span></div></div>
      </div>
      <div class="notes" id="notes"></div>
      <div id="questbox">
        <div class="qh" id="qh">Quest</div>
        <div class="qn" id="qn"></div>
        <div class="qo" id="qo"></div>
      </div>
      <div id="bossbar"><div class="bn" id="bossname"></div><div class="bb"><i id="bossfill" style="width:100%"></i></div></div>
      <div id="interact"></div>
    </div>

    <div id="toast"></div>
    <div id="subtitle"><span></span></div>
    <div id="nameplate"></div>
    <div id="storycard"><div class="sc-inner"><div class="sc-who" id="sc-who"></div><div class="sc-text" id="sc-text"></div></div></div>

    <div class="overlay" id="menu">
      <div class="panel">
        <div class="brand">
          <div class="fork">${CREST}</div>
          <h1 id="m-title">Ashlock</h1>
          <div class="sub" id="m-sub">The Winter Term</div>
        </div>
        <div class="menu">
          <button class="btn primary hidden" id="b-continue"></button>
          <button class="btn" id="b-play"></button>
          <button class="btn" id="b-options"></button>
          <button class="btn" id="b-credits"></button>
        </div>
        <div class="tagline" id="m-tag"></div>
      </div>
    </div>

    <div class="overlay hidden" id="options">
      <div class="panel">
        <div class="brand"><h1 style="font-size:40px" id="o-title">Options</h1></div>
        <div id="o-rows"></div>
        <div class="menu"><button class="btn primary" id="o-back"></button></div>
      </div>
    </div>

    <div class="overlay hidden" id="credits">
      <div class="panel">
        <div class="brand"><h1 style="font-size:36px" id="c-title">Credits</h1></div>
        <div class="credits-body" id="c-body"></div>
        <div class="menu"><button class="btn primary" id="c-back"></button></div>
      </div>
    </div>

    <div class="overlay hidden" id="loading">
      <div class="brand"><div class="fork spark">${CREST}</div><h1 style="font-size:46px">Ashlock</h1></div>
      <div class="msg" id="load-msg"></div>
      <div class="bar"><i id="load-fill"></i></div>
    </div>

    <div class="overlay hidden" id="pause">
      <div class="panel">
        <div class="brand"><h1 style="font-size:44px" id="p-title">Paused</h1></div>
        <div class="menu">
          <button class="btn primary" id="p-resume"></button>
          <button class="btn" id="p-options"></button>
          <button class="btn" id="p-restart"></button>
        </div>
        <div class="tagline" id="p-controls"></div>
      </div>
    </div>

    <div class="overlay hidden" id="gameover">
      <div class="panel">
        <div class="brand"><h1 style="font-size:40px;background:linear-gradient(180deg,#ff8a9a,#b6332c);-webkit-background-clip:text;background-clip:text;color:transparent" id="go-title"></h1></div>
        <div class="tagline" id="go-hint"></div>
        <div class="menu"><button class="btn primary" id="go-retry"></button></div>
      </div>
    </div>

    <div class="overlay hidden" id="win">
      <div class="panel">
        <div class="brand"><div class="fork">${CREST}</div><h1 style="font-size:40px" id="w-title"></h1></div>
        <div class="tagline" id="w-hint"></div>
        <div class="menu"><button class="btn primary" id="w-retry"></button></div>
      </div>
    </div>
    `;
    this.root.appendChild(d);
    this.subEl = document.querySelector('#subtitle span')!;
    this.buildNotes();
    this.wire();
    this.applyText();
  }

  private buildNotes() {
    const box = document.getElementById('notes')!;
    box.innerHTML = '';
    NOTES.forEach((n, i) => {
      const el = document.createElement('div');
      el.className = 'note' + (i === 0 ? ' active' : '');
      el.id = 'note-' + i;
      el.style.setProperty('--c', '#' + n.color.toString(16));
      el.innerHTML = `<div class="kb">${i + 1}</div><div class="glyph" style="color:#${n.color.toString(16)}">${NOTE_GLYPHS[i]}</div><div class="nm" id="nm-${i}"></div><div class="cd" id="cd-${i}"></div>`;
      el.style.pointerEvents = 'auto'; el.style.cursor = 'pointer';
      el.addEventListener('pointerdown', ev => { ev.preventDefault(); this.onPickNote?.(i); });
      box.appendChild(el);
    });
  }

  private wire() {
    const click = (id: string, fn: () => void) => document.getElementById(id)!.addEventListener('click', () => { fn(); });
    click('b-play', () => { this.hideAll(); this.onStart?.(); });
    click('b-continue', () => { this.hideAll(); this.onContinue?.(); });
    click('b-options', () => this.show('options'));
    click('b-credits', () => this.show('credits'));
    click('o-back', () => { this.hide('options'); if (this.pausedContext) this.show('pause'); else this.show('menu'); });
    click('c-back', () => this.show('menu'));
    click('p-resume', () => { this.hide('pause'); this.onResume?.(); });
    click('p-options', () => { this.pausedContext = true; this.hide('pause'); this.show('options'); });
    click('p-restart', () => { this.hideAll(); this.onRestart?.(); });
    click('go-retry', () => { this.hideAll(); this.onRestart?.(); });
    click('w-retry', () => { this.hideAll(); this.onRestart?.(); });
  }
  private pausedContext = false;

  private buildOptionRows() {
    const box = document.getElementById('o-rows')!;
    const seg = (label: string, opts: [string, string][], current: string, cb: (v: string) => void) => {
      const row = document.createElement('div'); row.className = 'row';
      const l = document.createElement('div'); l.className = 'lbl'; l.textContent = label; row.appendChild(l);
      const s = document.createElement('div'); s.className = 'seg';
      opts.forEach(([v, txt]) => {
        const b = document.createElement('button'); b.textContent = txt; if (v === current) b.className = 'active';
        b.addEventListener('click', () => { s.querySelectorAll('button').forEach(x => x.classList.remove('active')); b.classList.add('active'); cb(v); });
        s.appendChild(b);
      });
      row.appendChild(s); box.appendChild(row);
    };
    const slider = (label: string, val: number, cb: (v: number) => void) => {
      const row = document.createElement('div'); row.className = 'row';
      const l = document.createElement('div'); l.className = 'lbl'; l.textContent = label; row.appendChild(l);
      const i = document.createElement('input'); i.type = 'range'; i.min = '0'; i.max = '100'; i.value = String(Math.round(val * 100));
      i.addEventListener('input', () => cb(parseInt(i.value) / 100));
      row.appendChild(i); box.appendChild(row);
    };
    box.innerHTML = '';
    seg(t('language'), [['pt', 'PT-BR'], ['en', 'EN']], this.settings.lang, v => { this.settings.lang = v as Lang; setLang(v as Lang); this.applyText(); this.buildOptionRows(); this.emit(); });
    seg(t('quality'), [['low', t('low')], ['medium', t('medium')], ['high', t('high')]], this.settings.quality, v => { this.settings.quality = v as any; this.emit(); });
    slider(t('music'), this.settings.music, v => { this.settings.music = v; this.emit(); });
    slider(t('sfx'), this.settings.sfx, v => { this.settings.sfx = v; this.emit(); });
    seg(t('subtitles'), [['on', t('on')], ['off', t('off')]], this.settings.subs ? 'on' : 'off', v => { this.settings.subs = v === 'on'; this.emit(); });
  }
  private emit() { this.onSettingsChange?.(this.settings); }

  applyText() {
    const set = (id: string, key: string) => { const e = document.getElementById(id); if (e) e.textContent = t(key); };
    set('m-title', 'title'); set('m-sub', 'subtitle');
    set('b-play', 'play'); set('b-continue', 'continue'); set('b-options', 'options'); set('b-credits', 'credits');
    document.getElementById('m-tag')!.innerHTML = `${t('intro1')}<br>${t('intro2')}<br><span style="color:#9fe0ff">${t('intro3')}</span>`;
    set('o-title', 'options'); set('o-back', 'back');
    set('c-title', 'credits'); set('c-back', 'back');
    set('p-title', 'paused'); set('p-resume', 'resume'); set('p-options', 'options'); set('p-restart', 'restart');
    set('load-msg', 'loading');
    set('go-title', 'youDied'); set('go-hint', 'deathHint'); set('go-retry', 'tryAgain');
    set('w-title', 'victory'); set('w-hint', 'victoryHint'); set('w-retry', 'tryAgain');
    set('qh', 'quest'); set('hplbl', 'health'); set('reslbl', 'resonance');
    NOTES.forEach((n, i) => { const e = document.getElementById('nm-' + i); if (e) e.textContent = t(n.key); });
    document.getElementById('p-controls')!.innerHTML = [
      t('controlsTitle') + ':', t('ctrl_move'), t('ctrl_aim'), t('ctrl_cast'), t('ctrl_switch'), t('ctrl_dash'), t('ctrl_interact'), t('ctrl_pause'),
    ].join('<br>');
    document.getElementById('c-body')!.innerHTML = `
      <h3>Ashlock: The Winter Term</h3>
      <p>${lang === 'pt' ? 'Um action RPG original. Mundo, escola, personagens, magias, criaturas e música 100% originais.' : 'An original action RPG. World, school, characters, spells, creatures and music are 100% original.'}</p>
      <h3>${lang === 'pt' ? 'Direção, código e design' : 'Direction, code & design'}</h3>
      <p>Claude (Anthropic) — ${lang === 'pt' ? 'engine Three.js procedural, sem assets externos.' : 'procedural Three.js engine, no external assets.'}</p>
      <h3>${lang === 'pt' ? 'Arte & Modelos' : 'Art & Models'}</h3>
      <p>${lang === 'pt' ? 'Todos os personagens e cenários são gerados por código (geometria procedural). Nenhum asset de terceiros foi usado.' : 'All characters and environments are generated in code (procedural geometry). No third-party assets used.'}</p>
      <h3>${lang === 'pt' ? 'Música & Som' : 'Music & Sound'}</h3>
      <p>${lang === 'pt' ? 'Trilha e efeitos sintetizados em tempo real via WebAudio — composição original "The Winter Term" em Ré menor.' : 'Score and effects synthesised in real time via WebAudio — original composition "The Winter Term" in D minor.'}</p>
      <h3>Hollowmere College</h3>
      <p>${lang === 'pt' ? 'Qualquer semelhança de clima com outras escolas de magia é proposital; o conteúdo é inteiramente original.' : 'Any thematic resemblance to other schools of magic is intentional in tone only; the content is entirely original.'}</p>`;
  }

  private show(id: string) { document.getElementById(id)!.classList.remove('hidden'); if (id === 'options') this.buildOptionRows(); if (id !== 'options') this.pausedContext = false; }
  private hide(id: string) { document.getElementById(id)!.classList.add('hidden'); }
  hideAll() { ['menu', 'options', 'credits', 'pause', 'gameover', 'win', 'loading'].forEach(i => this.hide(i)); }
  showMenu() { this.hideAll(); this.show('menu'); this.hideHUD(); }
  showHUD() { document.getElementById('hud')!.classList.remove('hidden'); }
  hideHUD() { document.getElementById('hud')!.classList.add('hidden'); }
  showPause() { this.show('pause'); }
  hidePause() { this.hide('pause'); }
  showGameOver() { this.show('gameover'); }
  showWin() { this.show('win'); }

  // loading
  showLoading() { this.hideAll(); this.show('loading'); }
  setProgress(p: number) { (document.getElementById('load-fill') as HTMLElement).style.width = Math.round(p * 100) + '%'; }
  hideLoading() { this.hide('loading'); }

  // live HUD
  setHealth(cur: number, max: number) {
    (document.getElementById('hpf') as HTMLElement).style.width = Math.max(0, cur / max * 100) + '%';
    document.getElementById('hpnum')!.textContent = Math.max(0, Math.ceil(cur)).toString();
  }
  setResonance(cur: number, max: number) {
    (document.getElementById('resf') as HTMLElement).style.width = Math.max(0, cur / max * 100) + '%';
    document.getElementById('resnum')!.textContent = Math.max(0, Math.ceil(cur)).toString();
  }
  setNote(i: number) { NOTES.forEach((_, k) => document.getElementById('note-' + k)!.classList.toggle('active', k === i)); }
  setCooldown(i: number, frac: number) { (document.getElementById('cd-' + i) as HTMLElement).style.transform = `scaleY(${Math.max(0, frac)})`; }

  setQuest(name: string, obj: string, done = false) {
    document.getElementById('qn')!.textContent = name;
    const o = document.getElementById('qo')!; o.textContent = obj; o.classList.toggle('done', done);
  }
  setTip(html: string) { const e = document.getElementById('tip')!; e.innerHTML = html; e.style.transition = 'opacity 1.2s'; e.style.opacity = '1'; }
  fadeTip() { const e = document.getElementById('tip')!; e.style.opacity = '0'; }

  toast(text: string, big = false, dur = 2.4) {
    const el = document.getElementById('toast')!;
    el.innerHTML = big ? `<span class="big">${text}</span>` : text;
    el.classList.add('show'); this.toastTimer = dur;
  }
  interact(text: string | null) {
    const el = document.getElementById('interact')!;
    if (text) { el.textContent = text; el.classList.add('show'); } else el.classList.remove('show');
  }
  subtitle(text: string, dur = 3.2) {
    if (!this.settings.subs) return;
    this.subEl.textContent = text;
    document.getElementById('subtitle')!.classList.add('show');
    this.subTimer = dur;
  }
  chordFlash(sx: number, sy: number) {
    const el = document.getElementById('chordflash')!;
    el.style.setProperty('--cx', sx + '%'); el.style.setProperty('--cy', sy + '%');
    el.style.opacity = '1'; setTimeout(() => el.style.opacity = '0', 120);
  }
  damageFlash() { const el = document.getElementById('dmgflash')!; el.style.opacity = '1'; setTimeout(() => el.style.opacity = '0', 120); }
  boss(name: string | null, frac = 1) {
    const b = document.getElementById('bossbar')!;
    if (name === null) { b.classList.remove('show'); return; }
    b.classList.add('show'); document.getElementById('bossname')!.textContent = name;
    (document.getElementById('bossfill') as HTMLElement).style.width = Math.max(0, frac * 100) + '%';
  }
  fps(v: number) { document.getElementById('fps')!.textContent = v + ' FPS'; }

  private dmgPool: HTMLElement[] = [];
  private dmgHead = 0;
  private ensureDmgPool() {
    if (this.dmgPool.length) return;
    const host = document.getElementById('hud')!;
    for (let i = 0; i < 20; i++) {
      const e = document.createElement('div');
      e.style.cssText = 'position:fixed;z-index:23;pointer-events:none;font-weight:800;font-size:18px;text-shadow:0 2px 4px #000;opacity:0;transform:translate(-50%,-50%);transition:none;will-change:transform,opacity';
      host.appendChild(e); this.dmgPool.push(e);
    }
  }
  damageNumber(xPct: number, yPct: number, amount: number, color: string, crit = false) {
    this.ensureDmgPool();
    const e = this.dmgPool[this.dmgHead % this.dmgPool.length]; this.dmgHead++;
    e.textContent = (crit ? '✦' : '') + Math.round(amount);
    e.style.color = color; e.style.fontSize = (crit ? 26 : 18) + 'px';
    e.style.left = xPct + '%'; e.style.top = yPct + '%'; e.style.opacity = '1';
    e.style.transition = 'none'; e.style.transform = 'translate(-50%,-50%) scale(1.2)';
    requestAnimationFrame(() => {
      e.style.transition = 'transform .7s ease-out, opacity .7s ease-out';
      e.style.transform = `translate(-50%,-50%) translateY(-42px) scale(${crit ? 1.1 : 0.9})`;
      e.style.opacity = '0';
    });
  }

  // show/hide the Continue button (when a save exists)
  showContinue(on: boolean) { document.getElementById('b-continue')!.classList.toggle('hidden', !on); }

  // cinematic story card (centred, fades); who is optional speaker
  private storyTimer = 0;
  storyCard(text: string, who = '', dur = 4.2) {
    const el = document.getElementById('storycard')!;
    document.getElementById('sc-who')!.textContent = who;
    document.getElementById('sc-who')!.style.display = who ? 'block' : 'none';
    document.getElementById('sc-text')!.innerHTML = text;
    el.classList.add('show'); this.storyTimer = dur;
  }
  hideStoryCard() { document.getElementById('storycard')!.classList.remove('show'); this.storyTimer = 0; }

  // floating NPC nameplate
  nameplate(name: string | null, xPct = 50, yPct = 50) {
    const el = document.getElementById('nameplate')!;
    if (!name) { el.classList.remove('show'); return; }
    el.textContent = name; el.style.left = xPct + '%'; el.style.top = yPct + '%'; el.classList.add('show');
  }

  update(dt: number) {
    if (this.subTimer > 0) { this.subTimer -= dt; if (this.subTimer <= 0) document.getElementById('subtitle')!.classList.remove('show'); }
    if (this.toastTimer > 0) { this.toastTimer -= dt; if (this.toastTimer <= 0) document.getElementById('toast')!.classList.remove('show'); }
    if (this.storyTimer > 0) { this.storyTimer -= dt; if (this.storyTimer <= 0) this.hideStoryCard(); }
  }
}
