// Tab-Wechsel: Beim Tippen auf einen Knopf wird der passende Bereich gezeigt.
const knoepfe = document.querySelectorAll('.tabknopf');
const bereiche = document.querySelectorAll('.tab');

knoepfe.forEach(knopf => {
  knopf.addEventListener('click', () => {
    const ziel = knopf.dataset.ziel;

    knoepfe.forEach(k => k.classList.toggle('aktiv', k === knopf));
    bereiche.forEach(b => b.classList.toggle('aktiv', b.id === ziel));
  });
});
