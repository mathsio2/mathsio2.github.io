// La page se dessine : des curseurs, au nom des outils, cochent le tableau, tracent les cadres et écrivent les textes.
// Tout est déjà dans la page ; `finir()` la remet dans son état normal, à tout moment.
const OUTILS = ['Cisco', 'Debian', 'Windows Server', 'PowerShell', 'GLPI', 'VMware'];
/** Une couleur par curseur, la même que la compétence qu'il coche. */
const COULEURS = ['--c1', '--c2', '--c3', '--c4', '--c5', '--c6'];
const SORTIE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const racine = document.documentElement;
const attente = ms => new Promise(r => setTimeout(r, ms));
const enCours = new Set(); // dessins pas encore finis

function curseur(i) {
  const el = document.createElement('div');
  el.className = 'curseur';
  el.style.setProperty('--c', `var(${COULEURS[i]})`);
  el.innerHTML = '<svg width="20" height="22" viewBox="0 0 20 22" aria-hidden="true"><path d="M2 2l15 8.2-6.6 1.7L7 18.4z" fill="currentColor" stroke="var(--color-paper)" stroke-width="1.5"/></svg><b></b>';
  el.lastChild.textContent = OUTILS[i];
  return el;
}

/** Découpe le texte en lettres cachées ; rend les lettres et de quoi remettre le texte d'origine. */
function decouper(el) {
  const avant = el.innerHTML, texte = el.textContent;
  el.textContent = '';
  const lettres = [...texte].map(l => {
    const s = document.createElement('span');
    s.style.cssText = 'display:inline;opacity:0';
    s.textContent = l;
    el.append(s);
    return s;
  });
  return { lettres, remettre: () => { el.innerHTML = avant; } };
}

async function dessiner(elements, nombre) {
  const p = { fini: false, anims: new Set(), remettre: new Set() };
  const calque = document.createElement('div');
  calque.className = 'calque';
  calque.setAttribute('aria-hidden', 'true');
  document.body.append(calque);
  p.finir = () => {
    if (p.fini) return;
    p.fini = true;
    enCours.delete(p);
    p.anims.forEach(a => a.cancel());
    p.remettre.forEach(f => f());
    elements.forEach(e => e.classList.remove('attend'));
    calque.remove();
  };
  const animer = async (el, images, duree, easing = SORTIE) => {
    if (p.fini) return;
    const a = el.animate(images, { duration: duree, easing, fill: 'forwards' });
    p.anims.add(a);
    await a.finished.catch(() => {});
  };
  // Un élément peut être réservé à un curseur (data-par) ; le reste va au premier libre.
  const file = [...elements];
  const suivant = i => {
    const n = file.findIndex(e => !e.dataset.par || Number(e.dataset.par) % nombre === i);
    return n < 0 ? null : file.splice(n, 1)[0];
  };
  const travailler = async i => {
    await attente(i * 90);
    const c = curseur(i);
    let x = innerWidth * (0.15 + 0.14 * i), y = scrollY + innerHeight + 40;
    const aller = async (nx, ny, duree, easing) => {
      const de = `translate(${x}px, ${y}px)`;
      x = nx; y = ny;
      await animer(c, [{ transform: de }, { transform: `translate(${x}px, ${y}px)` }], duree, easing);
    };
    c.style.transform = `translate(${x}px, ${y}px)`;
    calque.append(c);
    for (let el; !p.fini && (el = suivant(i));) {
      const r = el.getBoundingClientRect();
      if (el.dataset.dessin === 'coche') {
        // Une case du tableau : le curseur passe dessus et la coche.
        await aller(r.left + r.width / 2, r.top + scrollY + r.height / 2, 260);
        if (p.fini) return;
        el.classList.remove('attend');
        await animer(el, [{ transform: 'scale(0)' }, { transform: 'scale(1)' }], 140);
        el.getAnimations().forEach(a => { if (p.anims.has(a)) a.cancel(); });
        continue;
      }
      const g = r.left + scrollX - 6, h = r.top + scrollY - 6, l = r.width + 12, H = r.height + 12;
      await aller(g, h, 420);
      if (p.fini) return;
      const cadre = document.createElement('div');
      cadre.className = 'cadre';
      cadre.style.cssText = `--c:var(${COULEURS[i]});left:${g}px;top:${h}px;width:${l}px;height:${H}px`;
      calque.prepend(cadre);
      const trait = 'cubic-bezier(0.65, 0, 0.35, 1)';
      await Promise.all([
        aller(Math.min(g + l, innerWidth - 110), h + H, 380, trait),
        animer(cadre, [{ clipPath: 'inset(0 100% 100% 0)' }, { clipPath: 'inset(0)' }], 380, trait),
      ]);
      if (p.fini) return;
      if (el.dataset.dessin === 'texte') {
        const { lettres, remettre } = decouper(el);
        p.remettre.add(remettre);
        el.classList.remove('attend');
        const pas = Math.min(45, 1100 / lettres.length);
        const debut = performance.now();
        for (let n = 0; n < lettres.length && !p.fini;) {
          await new Promise(requestAnimationFrame);
          const but = Math.min(lettres.length, Math.floor((performance.now() - debut) / pas) + 1);
          while (n < but) lettres[n++].style.opacity = 1;
          const q = lettres[n - 1].getBoundingClientRect();
          x = q.right + scrollX + 2; y = q.bottom + scrollY - q.height * 0.35;
          c.getAnimations().forEach(a => a.cancel());
          c.style.transform = `translate(${x}px, ${y}px)`;
        }
        if (p.fini) return;
        remettre();
        p.remettre.delete(remettre);
      } else {
        el.classList.remove('attend');
        await animer(el, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], 420);
        el.getAnimations().forEach(a => { if (p.anims.has(a)) a.cancel(); });
      }
      animer(cadre, [{ opacity: 1 }, { opacity: 0 }], 260).then(() => cadre.remove());
    }
    await aller(Math.min(x + 60, innerWidth), scrollY + innerHeight + 60, 600, 'cubic-bezier(0.7, 0, 0.84, 0)');
  };
  enCours.add(p);
  await Promise.all(Array.from({ length: nombre }, (_, i) => travailler(i)));
  p.finir();
}

const tous = zone => [...zone.querySelectorAll('[data-dessin]')];
let guet = null;

/** Tout arrêter et tout montrer. */
function toutMontrer() {
  guet?.disconnect();
  enCours.forEach(p => p.finir());
  racine.classList.remove('dessin');
  document.querySelectorAll('.attend').forEach(e => e.classList.remove('attend'));
  document.querySelector('.passer')?.remove();
}

async function lancer() {
  toutMontrer();
  window.dessinParti = true;
  const accueil = tous(document.querySelector('.accueil'));
  const sections = [...document.querySelectorAll('main > section')];
  [...accueil, ...sections.flatMap(tous)].forEach(e => e.classList.add('attend'));
  const passer = document.createElement('button');
  passer.className = 'btn passer';
  passer.type = 'button';
  passer.textContent = 'Passer';
  passer.onclick = toutMontrer;
  document.body.append(passer);
  try { sessionStorage.setItem('dessin-vu' + location.pathname, '1'); } catch { /* navigation privée */ }
  // Les sections suivantes se dessinent quand on y arrive.
  guet = new IntersectionObserver(vus => vus.forEach(v => {
    if (!v.isIntersecting) return;
    guet.unobserve(v.target);
    dessiner(tous(v.target), 4);
  }), { rootMargin: '0px 0px -25% 0px' });
  await dessiner(accueil, OUTILS.length);
  passer.remove();
  if (document.querySelector('.attend')) sections.forEach(s => guet.observe(s));
}

document.getElementById('revoir').onclick = () => { scrollTo({ top: 0, behavior: 'instant' }); lancer(); };
// La largeur seulement : sur téléphone, la barre d'adresse change la hauteur quand on défile.
let largeur = innerWidth;
addEventListener('resize', () => { if (innerWidth !== largeur) { largeur = innerWidth; if (enCours.size) toutMontrer(); } });
if (racine.classList.contains('dessin')) {
  Promise.race([document.fonts.ready, attente(1500)]).then(() => { racine.classList.remove('dessin'); lancer(); });
}
