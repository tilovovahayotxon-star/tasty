const API = 'https://www.themealdb.com/api/json/v1/1/';
const $ = s => document.querySelector(s);
const app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('tasty:' + k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem('tasty:' + k, JSON.stringify(v)); } catch {} };
let meals = [], cats = [], favs = load('favs', []), plan = load('plan', {}), shop = load('shop', []), timer;
const filter = { q: '', category: '', area: '', sort: 'az', count: 24, list: false };

const getJSON = async path => { const r = await fetch(API + path); if (!r.ok) throw new Error(r.status); return r.json(); };
const ingredients = m => Array.from({ length: 20 }, (_, i) => `${m['strMeasure' + (i + 1)] || ''} ${m['strIngredient' + (i + 1)] || ''}`.trim()).filter((_, i) => m['strIngredient' + (i + 1)]?.trim());
const byId = id => meals.find(m => m.idMeal === id);
const unique = key => [...new Set(meals.map(m => m[key]).filter(Boolean))].sort();

const card = m => `<article class="card dish"><a class="thumb" href="#recipe/${m.idMeal}"><img loading="lazy" src="${esc(m.strMealThumb)}" alt="${esc(m.strMeal)}"></a><div class="info"><h3>${esc(m.strMeal)}</h3>
<p>🍽 ${esc(m.strCategory)}${m.strArea ? '<br>🌍 ' + esc(m.strArea) : ''}<br>🥕 ${ingredients(m).length} ingredients</p>
<a class="go" href="#recipe/${m.idMeal}" aria-label="View Recipe">↗</a> <button class="heart" data-fav="${m.idMeal}" aria-label="Favorite">${favs.includes(m.idMeal) ? '♥' : '♡'}</button></div></article>`;
const grid = (list, cls = '') => list.length ? `<div class="grid dishes ${cls}">${list.map(card).join('')}</div>` : '<p class="chip">No recipes here yet. <a href="#recipes"><b>Browse recipes</b></a></p>';

function results() {
  const q = filter.q.trim().toLowerCase();
  const found = meals.filter(m => (!filter.category || m.strCategory === filter.category) && (!filter.area || m.strArea === filter.area) &&
    (!q || [m.strMeal, ...ingredients(m)].some(s => s.toLowerCase().includes(q))))
    .sort((a, b) => a.strMeal.localeCompare(b.strMeal) * (filter.sort === 'za' ? -1 : 1));
  $('#results').innerHTML = `<p>${found.length} recipes</p>${grid(found.slice(0, filter.count), filter.list ? 'list' : '')}${found.length > filter.count ? '<div class="row"><button data-act="more">Load more</button></div>' : ''}`;
}
const select = (name, label, values) => `<select data-filter="${name}" aria-label="${label}"><option value="">${label}</option>${values.map(v => `<option ${filter[name] === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>`;

const views = {
  home() {
    const hero = meals.find(m => m.strCategory === 'Vegetarian') || meals[0];
    const picks = ['Chicken', 'Seafood', 'Pasta', 'Vegetarian', 'Beef', 'Dessert'].map(c => meals.find(m => m.strCategory === c)).filter(Boolean);
    return `<section class="banner"><img class="plate right" src="${esc(hero.strMealThumb)}" alt=""><img class="plate left" src="${esc((picks[1] || hero).strMealThumb)}" alt="">
    <h1>Discover Delicious &amp; Healthy Recipes</h1><p>Find your favorite meals, explore new flavors and make every meal special.</p>
    <form id="search" class="row"><input name="q" placeholder="Dish or ingredient"><button>Search</button></form>
    <div class="row"><a class="btn leaf" href="#recipes">Explore Recipes</a><button class="leaf" data-act="surprise">Surprise Me</button></div></section>
    ${grid(picks, 'featured')}
    <h2>Popular Categories</h2><div class="row">${unique('strCategory').map(c => `<a class="chip" href="#category/${encodeURIComponent(c)}">${esc(c)}</a>`).join('')}</div>
    ${['Vegetarian', 'Chicken', 'Seafood', 'Pasta', 'Breakfast', 'Dessert'].map(c => `<h2>${c} recipes</h2>${grid(meals.filter(m => m.strCategory === c).slice(0, 4))}`).join('')}`;
  },
  recipes: () => `<h1>Recipes</h1><div class="row"><input data-filter="q" value="${esc(filter.q)}" placeholder="Dish or ingredient">${select('category', 'All categories', unique('strCategory'))}${select('area', 'All countries', unique('strArea'))}
    <select data-filter="sort" aria-label="Sort"><option value="az">A to Z</option><option value="za" ${filter.sort === 'za' ? 'selected' : ''}>Z to A</option></select><button data-act="layout">Grid / List</button></div><div id="results"></div>`,
  categories: () => `<h1>Categories</h1><div class="grid">${cats.map(c => `<a class="card" href="#category/${encodeURIComponent(c.strCategory)}"><img src="${esc(c.strCategoryThumb)}" alt=""><div><h3>${esc(c.strCategory)}</h3><p>${esc(c.strCategoryDescription.slice(0, 110))}…</p><b>${meals.filter(m => m.strCategory === c.strCategory).length} recipes loaded</b></div></a>`).join('')}</div>`,
  favorites: () => `<h1>Favorites</h1>${grid(meals.filter(m => favs.includes(m.idMeal)))}`,
  recipe(id) {
    const m = byId(id);
    if (!m) return '<h1>Recipe not found</h1>';
    const steps = m.strInstructions.split(/\r?\n/).map(s => s.trim()).filter(s => s && !/^(step\s*)?\d+\.?$/i.test(s));
    return `<section class="two"><img class="big" src="${esc(m.strMealThumb)}" alt=""><div><h1>${esc(m.strMeal)}</h1><p>${esc([m.strCategory, m.strArea].filter(Boolean).join(', '))}</p>
    <div class="row"><button data-fav="${id}">${favs.includes(id) ? '♥ Saved' : '♡ Favorite'}</button><button data-act="share">Share</button><button data-shop="${id}">Add to shopping list</button>${m.strYoutube?.startsWith('https://') ? `<a class="btn" target="_blank" rel="noopener" href="${esc(m.strYoutube)}">YouTube</a>` : ''}</div>
    <div class="row chip"><input id="min" type="number" min="1" value="10" aria-label="Minutes"><button data-act="timer">Start timer</button><b id="time"></b></div></div></section>
    <section class="two"><div><h2>Ingredients</h2>${ingredients(m).map(x => `<label class="item"><input type="checkbox"><span>${esc(x)}</span></label>`).join('')}</div>
    <div><h2>Instructions</h2>${steps.map((s, i) => `<label class="item"><input type="checkbox"><span><b>${i + 1}.</b> ${esc(s)}</span></label>`).join('')}</div></section>
    <h2>Related recipes</h2>${grid(meals.filter(x => x.strCategory === m.strCategory && x !== m).slice(0, 4))}`;
  },
  planner() {
    const options = [...meals].sort((a, b) => a.strMeal.localeCompare(b.strMeal));
    return `<h1>Meal Planner</h1><div class="grid">${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(d => `<div class="card"><div><h2>${d}</h2>${['Breakfast', 'Lunch', 'Dinner'].map(t => `<p>${t}<br><select style="width:100%" data-plan="${d}-${t}"><option value="">Choose</option>${options.map(m => `<option value="${m.idMeal}" ${plan[`${d}-${t}`] === m.idMeal ? 'selected' : ''}>${esc(m.strMeal)}</option>`).join('')}</select></p>`).join('')}</div></div>`).join('')}</div>`;
  },
  shopping: () => `<h1>Shopping List</h1><form id="add" class="row"><input name="item" placeholder="Ingredient" required><button>Add</button><button type="button" data-act="clear">Clear all</button></form>
    ${shop.map((x, i) => `<div class="item"><input type="checkbox" data-done="${i}" ${x.done ? 'checked' : ''}><span>${esc(x.name)}</span><button data-del="${i}" aria-label="Delete">✕</button></div>`).join('') || '<p class="chip">Your list is empty. Add an item or open a recipe.</p>'}`,
  about: () => `<h1>About Tasty</h1><p>Tasty helps you find recipes and cook them at home.</p><h2>Our goal</h2><p>To make home cooking easier, from choosing a dish to writing the shopping list.</p><h2>Why Tasty?</h2><p>Search by dish or ingredient, save favorites and plan your week in one place.</p><h2>Healthy lifestyle</h2><p>Add vegetables to your plate, drink water and plan meals ahead.</p>`
};

function render(keep) {
  clearInterval(timer);
  const [page, arg] = (location.hash.slice(1) || 'home').split('/');
  if (page === 'category') { Object.assign(filter, { category: decodeURIComponent(arg), q: '', area: '', count: 24 }); location.replace('#recipes'); return; }
  const y = scrollY;
  app.innerHTML = (views[page] || views.home)(arg);
  if (page === 'recipes') results();
  $('#nav').classList.remove('open');
  scrollTo(0, keep ? y : 0);
}

document.addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t) return;
  const { act, fav, del, shop: add } = t.dataset;
  if (t.id === 'menu') $('#nav').classList.toggle('open');
  if (fav) {
    favs = favs.includes(fav) ? favs.filter(x => x !== fav) : [...favs, fav]; save('favs', favs);
    const on = favs.includes(fav);
    if (location.hash === '#favorites') render(true); else t.textContent = t.textContent.length > 1 ? (on ? '♥ Saved' : '♡ Favorite') : (on ? '♥' : '♡');
  }
  if (add) { ingredients(byId(add)).forEach(name => shop.push({ name })); save('shop', shop); t.textContent = 'Added ✓'; t.disabled = true; }
  if (del) { shop.splice(+del, 1); save('shop', shop); render(true); }
  if (act === 'clear' && confirm('Clear the whole list?')) { shop = []; save('shop', shop); render(true); }
  if (act === 'surprise') location.hash = 'recipe/' + meals[Math.floor(Math.random() * meals.length)].idMeal;
  if (act === 'more') { filter.count += 24; results(); }
  if (act === 'layout') { filter.list = !filter.list; results(); }
  if (act === 'share') navigator.clipboard?.writeText(location.href).then(() => t.textContent = 'Link copied', () => t.textContent = 'Copy failed');
  if (act === 'timer') {
    clearInterval(timer);
    const end = Date.now() + Math.max(1, +$('#min').value) * 60000;
    const tick = () => { const s = Math.max(0, Math.round((end - Date.now()) / 1000)); $('#time').textContent = s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : 'Time’s up!'; if (!s) clearInterval(timer); };
    timer = setInterval(tick, 500); tick();
  }
});
document.addEventListener('input', e => { const k = e.target.dataset.filter; if (k) { filter[k] = e.target.value; filter.count = 24; results(); } });
document.addEventListener('change', e => {
  const { plan: slot, done } = e.target.dataset;
  if (slot) { plan[slot] = e.target.value; save('plan', plan); }
  if (done) { shop[done].done = e.target.checked; save('shop', shop); }
});
document.addEventListener('submit', e => {
  e.preventDefault();
  const data = new FormData(e.target);
  if (e.target.id === 'search') { Object.assign(filter, { q: data.get('q'), category: '', area: '', count: 24 }); location.hash = 'recipes'; }
  if (e.target.id === 'add' && data.get('item').trim()) { shop.push({ name: data.get('item').trim() }); save('shop', shop); render(true); }
});

async function start() {
  app.innerHTML = '<p>Loading recipes…</p>';
  const parts = await Promise.allSettled([...'abcdefghijklmnopqrstuvwxyz'].map(l => getJSON('search.php?f=' + l)));
  meals = [...new Map(parts.flatMap(p => p.value?.meals || []).map(m => [m.idMeal, m])).values()];
  if (!meals.length) { app.innerHTML = '<p>Recipes couldn’t load. Check your connection.</p><button onclick="start()">Try again</button>'; return; }
  cats = (await getJSON('categories.php').catch(() => ({}))).categories || [];
  addEventListener('hashchange', () => render());
  render();
}
start();
