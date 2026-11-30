/* ==========================================================================
   FLEXARION · script.js
   JavaScript vanilla, sans dépendance. À charger avec <script src="script.js" defer>.

   Tout est de l'amélioration progressive : sans JavaScript, le site reste lisible
   (le texte des recettes, la FAQ en <details> et la navigation fonctionnent).

   Sommaire
    1. Navigation (menu mobile, page courante)
    2. Liens externes sécurisés
    3. Onglets du carnet de recettes (Boissons / Sucreries)
    4. Commande au hasard & sandwich mystère
    5. Barista alien (bulle qui répond)
    6. Images de maquette absentes
    7. Formulaire de contact
    8. Kit presse : boutons « copier »
    9. Divers (année du pied de page)
   ========================================================================== */
(() => {
  'use strict';

  const $ = (selecteur, contexte = document) => contexte.querySelector(selecteur);
  const $$ = (selecteur, contexte = document) => Array.from(contexte.querySelectorAll(selecteur));

  const mouvementReduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const defilement = mouvementReduit ? 'auto' : 'smooth';

  // Le CSS s'appuie sur cette classe pour n'activer le menu burger que si le script tourne.
  document.documentElement.classList.add('js');


  /* ------------------------------------------------------------------------
     1. NAVIGATION
     ------------------------------------------------------------------------ */
  function initNavigation() {
    const bouton = $('.nav-toggle');
    const menu = $('#menu-principal') || $('.nav-principale');
    if (!bouton || !menu) return;

    const estOuvert = () => menu.classList.contains('est-ouverte');

    const ouvrir = () => {
      menu.classList.add('est-ouverte');
      bouton.setAttribute('aria-expanded', 'true');
      bouton.setAttribute('aria-label', 'Fermer le menu');
    };

    const fermer = (rendreLeFocus = false) => {
      menu.classList.remove('est-ouverte');
      bouton.setAttribute('aria-expanded', 'false');
      bouton.setAttribute('aria-label', 'Ouvrir le menu');
      if (rendreLeFocus) bouton.focus();
    };

    bouton.addEventListener('click', () => (estOuvert() ? fermer() : ouvrir()));

    // Échap referme le menu et rend le focus au bouton
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && estOuvert()) fermer(true);
    });

    // Un clic sur un lien, ou en dehors de l'enseigne, referme aussi le menu
    document.addEventListener('click', (e) => {
      if (!estOuvert()) return;
      const surUnLien = e.target.closest('.nav-principale a');
      const dehors = !menu.contains(e.target) && !bouton.contains(e.target);
      if (surUnLien || dehors) fermer();
    });

    // Retour au grand écran : on referme proprement
    window.matchMedia('(min-width: 901px)').addEventListener('change', (e) => {
      if (e.matches) fermer();
    });
  }

  // Si le HTML n'a pas posé aria-current, on le déduit de l'URL.
  function marquerPageCourante() {
    const liens = $$('.nav-principale a');
    if (!liens.length || liens.some((a) => a.hasAttribute('aria-current'))) return;

    const nettoyer = (chemin) => chemin.split(/[?#]/)[0].replace(/\.html$/, '');
    const segments = location.pathname.split('/').filter(Boolean);
    const courant = location.pathname.endsWith('/') || !segments.length
      ? 'index'
      : nettoyer(segments[segments.length - 1]);

    liens.forEach((a) => {
      const href = a.getAttribute('href') || '';
      const cible = nettoyer(href.split('/').filter(Boolean).pop() || 'index');
      if (cible === courant) a.setAttribute('aria-current', 'page');
    });
  }


  /* ------------------------------------------------------------------------
     2. LIENS EXTERNES : rel sécurisé + mention pour lecteurs d'écran
     ------------------------------------------------------------------------ */
  function securiserLiensExternes() {
    $$('a[target="_blank"]').forEach((lien) => {
      const rel = new Set((lien.getAttribute('rel') || '').split(/\s+/).filter(Boolean));
      rel.add('noopener');
      rel.add('noreferrer');
      lien.setAttribute('rel', Array.from(rel).join(' '));

      if (!$('.sr-only', lien)) {
        const mention = document.createElement('span');
        mention.className = 'sr-only';
        mention.textContent = ' (s’ouvre dans un nouvel onglet)';
        lien.append(mention);
      }
    });
  }


  /* ------------------------------------------------------------------------
     3. ONGLETS DU CARNET DE RECETTES
     Markup attendu :
       <div data-onglets>
         <div role="tablist"> <button role="tab" id="onglet-boissons"
              aria-controls="panneau-boissons" data-hash="boissons">…</button> … </div>
         <div role="tabpanel" id="panneau-boissons" aria-labelledby="onglet-boissons">…</div> …
       </div>
     Le contenu des recettes est écrit dans le HTML (lisible par les moteurs de recherche) ;
     le script ne fait qu'afficher le bon panneau.
     ------------------------------------------------------------------------ */
  const registreOnglets = new WeakMap();

  const retirerSurbrillance = (racine) => {
    $$('.recette-surlignee', racine).forEach((el) => el.classList.remove('recette-surlignee'));
  };

  function initOnglets() {
    $$('[data-onglets]').forEach((racine) => {
      const onglets = $$('[role="tab"]', racine);
      const panneaux = onglets.map((o) => document.getElementById(o.getAttribute('aria-controls')));
      if (!onglets.length || panneaux.some((p) => !p)) return;

      const activer = (cible, { focus = false, majHash = true } = {}) => {
        onglets.forEach((onglet, i) => {
          const actif = onglet === cible;
          onglet.setAttribute('aria-selected', String(actif));
          onglet.tabIndex = actif ? 0 : -1;
          panneaux[i].hidden = !actif;
        });
        retirerSurbrillance(racine);
        if (focus) cible.focus();
        if (majHash && cible.dataset.hash) history.replaceState(null, '', `#${cible.dataset.hash}`);
      };

      registreOnglets.set(racine, activer);

      onglets.forEach((onglet, i) => {
        onglet.addEventListener('click', () => activer(onglet));

        // Navigation au clavier : flèches, Début, Fin
        onglet.addEventListener('keydown', (e) => {
          let suivant;
          if (e.key === 'ArrowRight') suivant = (i + 1) % onglets.length;
          else if (e.key === 'ArrowLeft') suivant = (i - 1 + onglets.length) % onglets.length;
          else if (e.key === 'Home') suivant = 0;
          else if (e.key === 'End') suivant = onglets.length - 1;
          else return;
          e.preventDefault();
          activer(onglets[suivant], { focus: true });
        });
      });

      const depuisLeHash = () => onglets.find((o) => o.dataset.hash && o.dataset.hash === location.hash.slice(1));

      // État initial : #boissons ou #sucreries dans l'URL, sinon l'onglet marqué, sinon le premier
      const initial = depuisLeHash()
        || onglets.find((o) => o.getAttribute('aria-selected') === 'true')
        || onglets[0];
      activer(initial, { majHash: false });

      if (depuisLeHash()) {
        requestAnimationFrame(() => racine.scrollIntoView({ behavior: 'auto', block: 'start' }));
      }

      window.addEventListener('hashchange', () => {
        const cible = depuisLeHash();
        if (cible) activer(cible, { majHash: false });
      });
    });
  }


  /* ------------------------------------------------------------------------
     4. COMMANDE AU HASARD & SANDWICH MYSTÈRE
     ------------------------------------------------------------------------ */
  function initCommandeHasard() {
    $$('[data-commande-hasard]').forEach((bouton) => {
      const racine = bouton.closest('[data-onglets]') || $('[data-onglets]');
      if (!racine) return;

      const sortie = $('[data-commande-resultat]', racine);
      let derniere = null;

      bouton.addEventListener('click', () => {
        const recettes = $$('.recette', racine);
        if (!recettes.length) return;

        let choix;
        do {
          choix = recettes[Math.floor(Math.random() * recettes.length)];
        } while (recettes.length > 1 && choix === derniere);
        derniere = choix;

        const panneau = choix.closest('[role="tabpanel"]');
        const onglet = panneau && $(`[role="tab"][aria-controls="${panneau.id}"]`, racine);
        const activer = registreOnglets.get(racine);
        if (onglet && activer) activer(onglet, { majHash: false });

        retirerSurbrillance(racine);
        choix.classList.add('recette-surlignee');
        choix.scrollIntoView({ behavior: defilement, block: 'center' });

        const nom = $('h3', choix);
        if (sortie && nom) sortie.textContent = `Commande tirée au sort : ${nom.textContent.trim()}.`;
      });
    });
  }

  function initSandwichMystere() {
    const teintes = [
      { nom: 'menthe', hex: '#8FF0B8' },
      { nom: 'cyan', hex: '#4CE0D2' },
      { nom: 'jaune', hex: '#FFD166' },
      { nom: 'corail', hex: '#FF9B7B' },
      { nom: 'violet', hex: '#B388EB' },
      { nom: 'rose bonbon', hex: '#FF7EB6' },
      { nom: 'bleu ciel', hex: '#7FB2FF' },
    ];

    $$('[data-sandwich]').forEach((racine) => {
      const bouton = $('[data-sandwich-btn]', racine);
      const nom = $('[data-sandwich-nom]', racine);
      if (!bouton) return;

      let dernier = -1;
      bouton.addEventListener('click', () => {
        let n;
        do {
          n = Math.floor(Math.random() * teintes.length);
        } while (n === dernier);
        dernier = n;

        racine.style.setProperty('--teinte', teintes[n].hex);
        if (nom) nom.textContent = `Cette fois, le sandwich est ${teintes[n].nom}.`;
      });
    });
  }


  /* ------------------------------------------------------------------------
     5. BARISTA ALIEN : un clic sur sa tête, une nouvelle réplique.
     Répliques personnalisables par page : data-repliques='["…","…"]'
     La phrase écrite dans le HTML reste la première (et la seule vue par les robots).
     ------------------------------------------------------------------------ */
  function initBarista() {
    const repliquesParDefaut = [
      'Les étoiles prétendent n’avoir aucune préférence. Elles ont toutes une préférence.',
      'Un sucre, ou une constellation entière ?',
      'Oui, le café est brûlant. Non, ce n’est pas ma faute si Mercure l’a pris pour un défi.',
      'Je ne fais pas crédit aux comètes. Elles repassent tous les 76 ans pour régler.',
      'Aujourd’hui, le sandwich mystère est mystérieux. Je ne sais pas non plus.',
      'Chut, la machine à café réfléchit. Elle a des opinions.',
    ];

    $$('[data-barista]').forEach((racine) => {
      const avatar = $('.barista-avatar', racine);
      const bulle = $('[data-bulle]', racine) || $('.bulle', racine);
      if (!avatar || !bulle) return;

      let repliques = repliquesParDefaut;
      try {
        if (racine.dataset.repliques) repliques = JSON.parse(racine.dataset.repliques);
      } catch (erreur) {
        repliques = repliquesParDefaut;
      }

      bulle.setAttribute('aria-live', 'polite');

      const htmlInitial = bulle.innerHTML; // peut contenir des liens internes : on le conserve tel quel
      const total = repliques.length + 1;
      let indice = 0;

      avatar.addEventListener('click', () => {
        indice = (indice + 1) % total;
        if (indice === 0) bulle.innerHTML = htmlInitial;
        else bulle.textContent = repliques[indice - 1];

        // Petit sursaut du barista (relance l'animation à chaque clic)
        avatar.classList.remove('barista-secoue');
        void avatar.offsetWidth;
        avatar.classList.add('barista-secoue');
      });
    });
  }


  /* ------------------------------------------------------------------------
     6. MAQUETTES ABSENTES : un message d'aide plutôt qu'une icône cassée
     ------------------------------------------------------------------------ */
  function gererImagesAbsentes() {
    $$('.cadre-ecran img').forEach((img) => {
      const marquer = () => {
        const cadre = img.closest('.cadre-ecran');
        if (!cadre) return;
        cadre.classList.add('image-absente');
        cadre.dataset.placeholder = `Capture à déposer ici : ${img.getAttribute('src')}`;
      };

      if (img.complete && img.naturalWidth === 0) marquer();
      img.addEventListener('error', marquer, { once: true });
    });
  }


  /* ------------------------------------------------------------------------
     7. FORMULAIRE DE CONTACT
     Un site statique ne peut pas envoyer d'e-mail tout seul. Trois modes :
       - data-endpoint="https://formspree.io/f/xxxx"  → envoi réel (Formspree, Getform…)
       - data-mailto="adresse@exemple.fr"             → ouvre le client mail pré-rempli
       - aucun des deux                               → confirmation affichée, rien n'est transmis
     ------------------------------------------------------------------------ */
  function initFormulaire() {
    const form = $('[data-formulaire-contact]');
    if (!form) return;

    form.noValidate = true; // on affiche nos propres messages, plus lisibles
    const confirmation = $('[data-confirmation]');
    const erreurEnvoi = $('[data-erreur-envoi]');
    const boutonEnvoi = $('[type="submit"]', form);

    const zoneErreur = (champ) => {
      const id = `${champ.id}-erreur`;
      let zone = document.getElementById(id);
      if (!zone) {
        zone = document.createElement('p');
        zone.id = id;
        zone.className = 'champ-erreur';
        zone.hidden = true;
        (champ.closest('.champ') || champ.parentElement).append(zone);
      }
      const decrit = new Set((champ.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
      decrit.add(id);
      champ.setAttribute('aria-describedby', Array.from(decrit).join(' '));
      return zone;
    };

    const messageErreur = (champ) => {
      const v = champ.validity;
      if (v.valueMissing) return champ.type === 'checkbox' ? 'Cochez cette case pour continuer.' : 'Ce champ est à remplir.';
      if (v.typeMismatch && champ.type === 'email') return 'Cette adresse e-mail est incomplète : il manque une arobase ou un point.';
      if (v.tooShort) return `Encore un petit effort : ${champ.minLength} caractères minimum (il y en a ${champ.value.length}).`;
      return 'Cette valeur n’est pas valide.';
    };

    const valider = (champ) => {
      const zone = zoneErreur(champ);
      const ok = champ.checkValidity();
      champ.setAttribute('aria-invalid', String(!ok));
      zone.textContent = ok ? '' : messageErreur(champ);
      zone.hidden = ok;
      return ok;
    };

    // Une fois une erreur affichée, elle disparaît dès que la saisie est corrigée
    form.addEventListener('input', (e) => {
      if (e.target.getAttribute && e.target.getAttribute('aria-invalid') === 'true') valider(e.target);
    });

    const afficherConfirmation = (nom) => {
      const prenom = String(nom || '').trim().split(/\s+/)[0];
      $$('[data-confirmation-nom]').forEach((el) => { el.textContent = prenom || 'voyageur'; });
      form.reset();
      $$('[aria-invalid]', form).forEach((c) => c.setAttribute('aria-invalid', 'false'));
      form.hidden = true;
      if (erreurEnvoi) erreurEnvoi.hidden = true;

      if (confirmation) {
        confirmation.hidden = false;
        confirmation.focus();
        confirmation.scrollIntoView({ behavior: defilement, block: 'center' });
      }
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const champs = Array.from(form.elements).filter((el) => el.willValidate && el.name);
      const invalides = champs.filter((c) => !valider(c));
      if (invalides.length) {
        invalides[0].focus();
        return;
      }

      const donnees = new FormData(form);

      // Piège à robots : un humain ne remplit jamais ce champ caché
      if (donnees.get('site_web')) {
        afficherConfirmation(donnees.get('nom'));
        return;
      }

      try {
        if (boutonEnvoi) boutonEnvoi.disabled = true;

        if (form.dataset.endpoint) {
          const reponse = await fetch(form.dataset.endpoint, {
            method: 'POST',
            body: donnees,
            headers: { Accept: 'application/json' },
          });
          if (!reponse.ok) throw new Error('Envoi refusé');
        } else if (form.dataset.mailto) {
          const sujet = `[Flexarion] ${donnees.get('sujet') || 'Message depuis le site'}`;
          const corps = `Nom : ${donnees.get('nom')}\nE-mail : ${donnees.get('email')}\n\n${donnees.get('message')}`;
          window.location.href = `mailto:${form.dataset.mailto}?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(corps)}`;
        }

        afficherConfirmation(donnees.get('nom'));
      } catch (erreur) {
        if (erreurEnvoi) {
          erreurEnvoi.hidden = false;
          erreurEnvoi.focus();
        } else {
          window.alert('Le message n’a pas pu partir. Réessayez dans un instant, ou écrivez-nous directement à flexarionstudio@gmail.com ou sur Instagram (@flexarionstudio).');
        }
      } finally {
        if (boutonEnvoi) boutonEnvoi.disabled = false;
      }
    });

    // Bouton « Écrire un autre message »
    $$('[data-nouveau-message]').forEach((bouton) => {
      bouton.addEventListener('click', () => {
        if (confirmation) confirmation.hidden = true;
        form.hidden = false;
        const premier = $('input, select, textarea', form);
        if (premier) premier.focus();
      });
    });
  }


  /* ------------------------------------------------------------------------
     8. KIT PRESSE : copier un texte en un clic
     <button data-copier="#pitch-court">Copier le pitch court</button>
     ------------------------------------------------------------------------ */
  function initCopier() {
    $$('[data-copier]').forEach((bouton) => {
      const libelle = bouton.textContent;
      let minuteur;
      bouton.setAttribute('aria-live', 'polite');

      bouton.addEventListener('click', async () => {
        const cible = $(bouton.dataset.copier);
        if (!cible) return;
        const texte = cible.innerText.trim();

        let copie = false;
        try {
          await navigator.clipboard.writeText(texte);
          copie = true;
        } catch (erreur) {
          // Repli pour les navigateurs sans API presse-papiers
          const zone = document.createElement('textarea');
          zone.value = texte;
          zone.setAttribute('readonly', '');
          zone.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
          document.body.append(zone);
          zone.select();
          try { copie = document.execCommand('copy'); } catch (e) { copie = false; }
          zone.remove();
        }

        bouton.textContent = copie ? 'Copié, c’est dans la poche !' : 'Copie impossible : sélectionnez le texte à la main';
        clearTimeout(minuteur);
        minuteur = setTimeout(() => { bouton.textContent = libelle; }, 2600);
      });
    });
  }


  /* ------------------------------------------------------------------------
     9. DIVERS
     ------------------------------------------------------------------------ */
  function majAnnee() {
    $$('[data-annee]').forEach((el) => { el.textContent = new Date().getFullYear(); });
  }


  /* ------------------------------------------------------------------------
     DÉMARRAGE
     ------------------------------------------------------------------------ */
  const demarrer = () => {
    initNavigation();
    marquerPageCourante();
    securiserLiensExternes();
    initOnglets();
    initCommandeHasard();
    initSandwichMystere();
    initBarista();
    gererImagesAbsentes();
    initFormulaire();
    initCopier();
    majAnnee();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer);
  else demarrer();
})();
