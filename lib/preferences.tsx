'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { supabase } from './supabase'

export type Language = 'fr' | 'en'
export type Theme = 'light' | 'dark'

const fr = {
  'nav.loginPrompt': 'Déjà membre ?', 'nav.login': 'Se connecter', 'nav.logout': 'Déconnexion',
  'nav.profile': 'Mon espace', 'nav.credits': 'crédits', 'nav.recharge': 'Recharger',
  'home.eyebrow': 'LE STUDIO DES MUSICIENS', 'home.head1': 'Entends chaque', 'home.head2': 'partie.', 'home.head3': 'Maîtrise', 'home.head4': 'ton morceau.',
  'home.description': 'Sépare les voix et les instruments, retrouve les accords et travaille ton chant à ton rythme.',
  'home.start': 'Commencer gratuitement', 'home.audience': 'Pour les musiciens, les chorales et celles et ceux qui apprennent.',
  'home.preview': 'APERÇU DES PISTES', 'home.analysis': 'ANALYSE', 'home.oneSong': 'Un chant, quatre pistes', 'home.ready': 'PRÊTE', 'home.isolated': 'ISOLÉE',
  'home.chords': 'Détection des accords', 'home.key': 'TONALITÉ', 'home.sampleKey': 'LA mineur', 'home.feature1': 'Chaque piste à sa place', 'home.feature1d': 'Voix, batterie, basse et instruments séparés.',
  'home.feature2': 'Les accords sous les yeux', 'home.feature2d': 'Tonalité et piano synchronisés au morceau.', 'home.feature3': 'Travaille à ta façon', 'home.feature3d': 'Écoute, coupe ou isole une partie.',
  'home.ctaEyebrow': 'À TOI DE JOUER', 'home.ctaTitle1': 'Le prochain refrain', 'home.ctaTitle2': 'commence', 'home.ctaEnd': 'ici.', 'home.ctaDescription': 'Crée ton espace et retrouve tes morceaux au même endroit.',
  'home.audioVideo': 'Audio et vidéo · jusqu’à 50 Mo', 'home.oneSpace': 'Un espace pour chaque morceau', 'home.createAccount': 'Créer mon compte', 'home.top': 'Retour en haut', 'home.tagline': 'Fais de la place à chaque partie.',
  'auth.eyebrow': 'TON STUDIO MUSICAL', 'auth.heroSignup1': 'Chaque partie', 'auth.heroSignup2': 'a son espace.', 'auth.heroLogin1': 'Content de te', 'auth.heroLogin2': 'retrouver.', 'auth.signupPitch': 'Crée ton compte et commence à explorer tes morceaux, piste par piste.', 'auth.loginPitch': 'Retrouve tes chants, tes pistes et les accords là où tu les as laissés.',
  'auth.signupTitle': 'Créer un compte', 'auth.loginTitle': 'Se connecter', 'auth.signupBadge1': 'GRATUIT', 'auth.signupBadge2': 'POUR DÉMARRER', 'auth.loginBadge1': 'HEUREUX DE', 'auth.loginBadge2': 'TE REVOIR',
  'auth.name': 'Ton nom ou pseudo', 'auth.namePlaceholder': 'Comment t’appelle-t-on ?', 'auth.email': 'Adresse e-mail', 'auth.emailPlaceholder': 'toi@exemple.com',
  'auth.password': 'Mot de passe', 'auth.passwordPlaceholder': 'Au moins 6 caractères', 'auth.status': 'Tu te définis comme…', 'auth.choose': 'Choisir une réponse',
  'auth.musician': 'Musicien·ne', 'auth.singer': 'Chanteur·se', 'auth.learning': 'En apprentissage', 'auth.musicLover': 'Passionné·e de musique', 'auth.other': 'Autre',
  'auth.instruments': 'Quel(s) instrument(s) joues-tu ?', 'auth.otherInstrument': 'Précise ton instrument', 'auth.discovery': 'Comment as-tu connu Accorda ?',
  'auth.social': 'Réseaux sociaux', 'auth.friend': 'Un·e ami·e', 'auth.search': 'Recherche sur internet', 'auth.choir': 'Ma chorale ou mon groupe',
  'auth.signupSubmit': 'Créer mon espace', 'auth.loginSubmit': 'Se connecter', 'auth.loading': 'Un instant…', 'auth.haveAccount': 'Tu as déjà un compte ?',
  'auth.noAccount': 'Pas encore de compte ?', 'auth.createLink': 'Crée le tien', 'auth.loginLink': 'Connecte-toi', 'auth.backHome': 'Retour à l’accueil',
  'auth.confirmEmail': 'Confirme ton e-mail, puis connecte-toi.', 'auth.brandNote': 'Voix · Batterie · Basse · Accords',
  'profile.eyebrow': 'TON ESPACE PERSONNEL', 'profile.title1': 'Ton profil,', 'profile.title2': 'ta musique.', 'profile.description': 'Quelques repères pour adapter Accorda à ta pratique musicale.',
  'profile.info': 'MES INFORMATIONS', 'profile.who': 'Qui es-tu ?', 'profile.editable': 'MODIFIABLE\nÀ TOUT MOMENT', 'profile.name': 'Ton nom', 'profile.namePlaceholder': 'Ton nom ou pseudo', 'profile.email': 'Adresse e-mail',
  'profile.save': 'Enregistrer mon profil', 'profile.saving': 'Enregistrement…', 'profile.saved': 'Ton profil est à jour.', 'profile.saveError': 'Ton profil n’a pas pu être enregistré. Réessaie.',
  'profile.loadError': 'Impossible de charger ton profil. Réessaie dans un instant.', 'profile.loading': 'Chargement de ton espace…', 'profile.otherInstrument': 'Précise ton instrument', 'profile.discovery': 'Comment as-tu connu Accorda ?',
  'settings.title': 'Préférences', 'settings.language': 'Langue', 'settings.theme': 'Thème', 'settings.french': 'Français', 'settings.english': 'Anglais', 'settings.light': 'Clair', 'settings.dark': 'Sombre',
  'library.eyebrow': 'TON ESPACE MUSICAL', 'library.title1': 'Ton répertoire,', 'library.title2': 'à portée d’oreille.', 'library.description': 'Importe un morceau et retrouve chaque partie, isolée et prête à travailler.',
  'library.uploading': 'Envoi en cours…', 'library.drop': 'Dépose ton morceau ici', 'library.choose': 'Choisir un fichier', 'library.uploadHelp': 'ou clique pour choisir un fichier · audio ou vidéo · 50 Mo max',
  'library.uploadCost': 'Calcul du coût en crédits…', 'library.durationError': 'Impossible de lire la durée de ce fichier.', 'library.uploadingCost': 'Envoi en cours · {cost} crédit(s) estimé(s)…', 'library.uploadSuccess': 'Chant envoyé. Il apparaîtra ici dès qu’il sera prêt.',
  'library.uploadFailed': 'Envoi échoué : {error}', 'library.tooLarge': 'Fichier trop gros (50 Mo maximum).', 'library.songList': 'Mes chants', 'library.firstSong': 'Envoie un premier chant.',
  'library.selectedSong': 'MORCEAU SÉLECTIONNÉ', 'library.back': 'Retour au répertoire', 'library.songDescription': 'Écoute les pistes, ajuste la lecture et suis les accords en direct.',
  'library.creditPrepare': 'Préparation du paiement Mobile Money…', 'library.packUnavailable': 'Impossible de préparer le paiement.',
  'player.playLoading': 'Chargement des pistes', 'player.play': 'Écouter', 'player.pause': 'Pause', 'player.resume': 'Reprendre', 'player.position': 'Position dans le morceau', 'player.semitone': 'demi-ton', 'player.semitones': 'demi-tons',
  'player.speed': 'Vitesse de lecture', 'player.volume': 'Volume', 'player.pitch': 'Transposition du son et des accords', 'player.lowerPitch': 'Baisser la tonalité du son', 'player.raisePitch': 'Monter la tonalité du son',
  'player.loopStart': 'Début A', 'player.loopEnd': 'Fin B', 'player.loopOn': 'Boucle activée', 'player.loopRepeat': 'Répéter le passage',
  'player.mute': 'Couper', 'player.unmute': 'Réactiver', 'player.solo': 'Solo', 'player.exitSolo': 'Quitter solo', 'player.download': 'Télécharger', 'player.preparing': 'Préparation…',
  'player.transposeUnavailable': 'La transposition audio n’est pas disponible dans ce navigateur.', 'player.loadFailed': 'Chargement échoué : {error}', 'player.downloadFailed': 'Téléchargement échoué : {error}',
  'chords.none': 'Aucun accord disponible.', 'chords.key': 'Tonalité', 'chords.transpose': 'Transposition', 'chords.next': 'Ensuite', 'chords.end': 'fin', 'chords.saveError': 'Enregistrement impossible',
  'chords.edit': 'Corriger cet accord', 'chords.save': 'Enregistrer', 'chords.saving': 'Enregistrement…', 'chords.cancel': 'Annuler', 'chords.invalid': 'Entre un accord valide, par exemple Am, F#7 ou Cmaj7.', 'chords.saved': 'Accord corrigé.',
  'payment.checking': 'Vérification du paiement Mobile Money…', 'payment.waiting': 'Nous attendons la confirmation de SasPay…', 'payment.takingLong': 'La confirmation prend plus de temps que prévu. Tu peux relancer la vérification ou revenir au répertoire.', 'payment.missing': 'Référence de paiement manquante.', 'payment.login': 'Connecte-toi au même compte pour vérifier la recharge.',
  'payment.confirmed': 'Paiement confirmé. Tes crédits sont disponibles.', 'payment.verifyFailed': 'La vérification a échoué. Reviens au répertoire puis relance-la depuis le lien de paiement.',
  'payment.titlePaid': 'C’est crédité.', 'payment.titleError': 'Paiement à vérifier.', 'payment.titleLogin': 'Reconnecte-toi.', 'payment.titleWaiting': 'Encore un instant.',
  'payment.eyebrow': 'RECHARGE DE CRÉDITS', 'payment.newBalance': 'Nouveau solde : {credits} crédits', 'payment.retry': 'Vérifier à nouveau', 'payment.signIn': 'Se connecter', 'payment.back': 'Retour au répertoire',
  'status.uploaded': 'en attente', 'status.processing': 'séparation en cours', 'status.done': 'prêt', 'status.failed': 'échec',
  'stem.vocals': 'Voix', 'stem.drums': 'Batterie', 'stem.bass': 'Basse', 'stem.other': 'Autres', 'stem.piano': 'Piano', 'stem.guitar': 'Guitare',
} as const

export type TranslationKey = keyof typeof fr

const en: Record<TranslationKey, string> = {
  'nav.loginPrompt': 'Already a member?', 'nav.login': 'Sign in', 'nav.logout': 'Sign out', 'nav.profile': 'My space', 'nav.credits': 'credits', 'nav.recharge': 'Top up',
  'home.eyebrow': 'THE MUSICIANS’ STUDIO', 'home.head1': 'Hear every', 'home.head2': 'part.', 'home.head3': 'Master', 'home.head4': 'your song.',
  'home.description': 'Separate vocals and instruments, find the chords, and practise at your own pace.', 'home.start': 'Get started for free', 'home.audience': 'For musicians, choirs, and anyone learning music.',
  'home.preview': 'TRACK PREVIEW', 'home.analysis': 'ANALYSIS', 'home.oneSong': 'One song, four tracks', 'home.ready': 'READY', 'home.isolated': 'ISOLATED', 'home.chords': 'Chord detection', 'home.key': 'KEY', 'home.sampleKey': 'A minor',
  'home.feature1': 'Every track in its place', 'home.feature1d': 'Vocals, drums, bass, and instruments separated.', 'home.feature2': 'Chords at a glance', 'home.feature2d': 'Key and piano synced to your song.',
  'home.feature3': 'Practise your way', 'home.feature3d': 'Listen, mute, or solo any part.', 'home.ctaEyebrow': 'YOUR TURN', 'home.ctaTitle1': 'Your next chorus', 'home.ctaTitle2': 'starts', 'home.ctaEnd': 'here.',
  'home.ctaDescription': 'Create your space and keep your songs together.', 'home.audioVideo': 'Audio and video · up to 50 MB', 'home.oneSpace': 'A space for every song', 'home.createAccount': 'Create my account', 'home.top': 'Back to top', 'home.tagline': 'Make room for every part.',
  'auth.eyebrow': 'YOUR MUSIC STUDIO', 'auth.heroSignup1': 'Every part', 'auth.heroSignup2': 'has its space.', 'auth.heroLogin1': 'Good to', 'auth.heroLogin2': 'have you back.', 'auth.signupPitch': 'Create an account and explore your songs, track by track.', 'auth.loginPitch': 'Your songs, tracks, and chords are right where you left them.',
  'auth.signupTitle': 'Create an account', 'auth.loginTitle': 'Sign in', 'auth.signupBadge1': 'FREE TO', 'auth.signupBadge2': 'GET STARTED', 'auth.loginBadge1': 'GOOD TO', 'auth.loginBadge2': 'SEE YOU',
  'auth.name': 'Your name or nickname', 'auth.namePlaceholder': 'What should we call you?', 'auth.email': 'Email address', 'auth.emailPlaceholder': 'you@example.com', 'auth.password': 'Password', 'auth.passwordPlaceholder': 'At least 6 characters',
  'auth.status': 'How do you describe yourself?', 'auth.choose': 'Choose an answer', 'auth.musician': 'Musician', 'auth.singer': 'Singer', 'auth.learning': 'Learning', 'auth.musicLover': 'Music lover', 'auth.other': 'Other',
  'auth.instruments': 'Which instruments do you play?', 'auth.otherInstrument': 'Tell us which instrument', 'auth.discovery': 'How did you hear about Accorda?', 'auth.social': 'Social media', 'auth.friend': 'A friend', 'auth.search': 'Web search', 'auth.choir': 'My choir or band',
  'auth.signupSubmit': 'Create my space', 'auth.loginSubmit': 'Sign in', 'auth.loading': 'One moment…', 'auth.haveAccount': 'Already have an account?', 'auth.noAccount': 'New to Accorda?', 'auth.createLink': 'Create one', 'auth.loginLink': 'Sign in', 'auth.backHome': 'Back home', 'auth.confirmEmail': 'Confirm your email, then sign in.', 'auth.brandNote': 'Vocals · Drums · Bass · Chords',
  'profile.eyebrow': 'YOUR PERSONAL SPACE', 'profile.title1': 'Your profile,', 'profile.title2': 'your music.', 'profile.description': 'A few details to tailor Accorda to the way you make music.', 'profile.info': 'MY DETAILS', 'profile.who': 'About you', 'profile.editable': 'EDIT ANYTIME',
  'profile.name': 'Your name', 'profile.namePlaceholder': 'Your name or nickname', 'profile.email': 'Email address', 'profile.save': 'Save my profile', 'profile.saving': 'Saving…', 'profile.saved': 'Your profile is up to date.', 'profile.saveError': 'Could not save your profile. Please try again.', 'profile.loadError': 'Could not load your profile. Please try again.', 'profile.loading': 'Loading your space…', 'profile.otherInstrument': 'Tell us which instrument', 'profile.discovery': 'How did you hear about Accorda?',
  'settings.title': 'Preferences', 'settings.language': 'Language', 'settings.theme': 'Theme', 'settings.french': 'French', 'settings.english': 'English', 'settings.light': 'Light', 'settings.dark': 'Dark',
  'library.eyebrow': 'YOUR MUSIC SPACE', 'library.title1': 'Your songs,', 'library.title2': 'within earshot.', 'library.description': 'Upload a song and work with each isolated track.', 'library.uploading': 'Uploading…', 'library.drop': 'Drop your song here', 'library.choose': 'Choose a file', 'library.uploadHelp': 'or click to choose · audio or video · 50 MB max',
  'library.uploadCost': 'Calculating credit cost…', 'library.durationError': 'Could not read this file’s duration.', 'library.uploadingCost': 'Uploading · estimated {cost} credit(s)…', 'library.uploadSuccess': 'Song uploaded. It will appear here when it is ready.', 'library.uploadFailed': 'Upload failed: {error}', 'library.tooLarge': 'File is too large (50 MB maximum).', 'library.songList': 'My songs', 'library.firstSong': 'Upload your first song.',
  'library.selectedSong': 'SELECTED SONG', 'library.back': 'Back to my songs', 'library.songDescription': 'Listen to tracks, adjust playback, and follow the chords live.', 'library.creditPrepare': 'Preparing Mobile Money checkout…', 'library.packUnavailable': 'Could not prepare payment.',
  'player.playLoading': 'Loading tracks', 'player.play': 'Play', 'player.pause': 'Pause', 'player.resume': 'Resume', 'player.position': 'Song position', 'player.semitone': 'semitone', 'player.semitones': 'semitones', 'player.speed': 'Playback speed', 'player.pitch': 'Transpose audio and chords', 'player.lowerPitch': 'Lower song pitch', 'player.raisePitch': 'Raise song pitch',
  'player.loopStart': 'Loop start A', 'player.loopEnd': 'Loop end B', 'player.loopOn': 'Loop on', 'player.loopRepeat': 'Repeat section', 'player.volume': 'Volume', 'player.mute': 'Mute', 'player.unmute': 'Unmute', 'player.solo': 'Solo', 'player.exitSolo': 'Exit solo', 'player.download': 'Download', 'player.preparing': 'Preparing…', 'player.transposeUnavailable': 'Audio transposition is unavailable in this browser.', 'player.loadFailed': 'Loading failed: {error}', 'player.downloadFailed': 'Download failed: {error}',
  'chords.none': 'No chords available.', 'chords.key': 'Key', 'chords.transpose': 'Transpose', 'chords.next': 'Next', 'chords.end': 'end', 'chords.saveError': 'Could not save', 'chords.edit': 'Edit this chord', 'chords.save': 'Save', 'chords.saving': 'Saving…', 'chords.cancel': 'Cancel', 'chords.invalid': 'Enter a valid chord, for example Am, F#7, or Cmaj7.', 'chords.saved': 'Chord updated.',
  'payment.checking': 'Checking Mobile Money payment…', 'payment.waiting': 'Waiting for SasPay confirmation…', 'payment.takingLong': 'Confirmation is taking longer than expected. You can check again or return to your songs.', 'payment.missing': 'Payment reference is missing.', 'payment.login': 'Sign in to the same account to check your top-up.', 'payment.confirmed': 'Payment confirmed. Your credits are ready.', 'payment.verifyFailed': 'Verification failed. Return to your songs and reopen the payment link.',
  'payment.titlePaid': 'Credits added.', 'payment.titleError': 'Payment needs checking.', 'payment.titleLogin': 'Sign in again.', 'payment.titleWaiting': 'Just a moment.', 'payment.eyebrow': 'CREDIT TOP-UP', 'payment.newBalance': 'New balance: {credits} credits', 'payment.retry': 'Check again', 'payment.signIn': 'Sign in', 'payment.back': 'Back to my songs',
  'status.uploaded': 'waiting', 'status.processing': 'separating', 'status.done': 'ready', 'status.failed': 'failed', 'stem.vocals': 'Vocals', 'stem.drums': 'Drums', 'stem.bass': 'Bass', 'stem.other': 'Other', 'stem.piano': 'Piano', 'stem.guitar': 'Guitar',
}

type Preferences = {
  language: Language
  theme: Theme
  setLanguage: (language: Language) => void
  setTheme: (theme: Theme) => void
  t: (key: TranslationKey, values?: Record<string, string | number>) => string
}

const Context = createContext<Preferences | null>(null)

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>('fr')
  const [theme, setThemeState] = useState<Theme>('light')

  useEffect(() => {
    let cancelled = false
    const savedLanguage = localStorage.getItem('accorda-language')
    const savedTheme = localStorage.getItem('accorda-theme')
    if (savedLanguage === 'fr' || savedLanguage === 'en') setLanguageState(savedLanguage)
    if (savedTheme === 'light' || savedTheme === 'dark') setThemeState(savedTheme)

    async function loadAccountPreferences() {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return
      const { data } = await supabase.from('profiles').select('language, theme').eq('id', session.user.id).maybeSingle()
      if (cancelled || !data) return
      if (data.language === 'fr' || data.language === 'en') setLanguageState(data.language)
      if (data.theme === 'light' || data.theme === 'dark') setThemeState(data.theme)
    }
    void loadAccountPreferences()
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) void loadAccountPreferences()
    })
    return () => { cancelled = true; subscription.unsubscribe() }
  }, [])

  useEffect(() => {
    localStorage.setItem('accorda-language', language)
    document.documentElement.lang = language
  }, [language])
  useEffect(() => {
    localStorage.setItem('accorda-theme', theme)
    document.documentElement.dataset.theme = theme
  }, [theme])

  const translate = useCallback((key: TranslationKey, values: Record<string, string | number> = {}) => Object.entries(values).reduce((message, [name, replacement]) => message.replaceAll(`{${name}}`, String(replacement)), (language === 'en' ? en[key] : fr[key]) ?? fr[key]), [language])
  const value = useMemo<Preferences>(() => ({
    language,
    theme,
    setLanguage: setLanguageState,
    setTheme: setThemeState,
    t: translate,
  }), [language, theme, translate])
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function usePreferences() {
  const value = useContext(Context)
  if (!value) throw new Error('usePreferences must be used within PreferencesProvider')
  return value
}
