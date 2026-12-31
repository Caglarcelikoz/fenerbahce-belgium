import type { Language } from '@/shared/languages/languages';

type Text = Record<Language, string> & { where: string };

const PAY = 'Ödeme sayfası';

/**
 * Every fixed text of the site. The board can change them in the CMS; until then these apply.
 * Dutch, French and English are drafts until someone marks them as checked there.
 * {tarih} and {tutar} are filled in with the date and the amount.
 */
export const TEXTS = {
  skip: { where: 'Klavye ve ekran okuyucu', tr: 'İçeriğe geç', nl: 'Naar de inhoud', fr: 'Aller au contenu', en: 'Skip to content' },
  menu: { where: 'Üst menü, telefonda', tr: 'Menü', nl: 'Menu', fr: 'Menu', en: 'Menu' },
  languages: { where: 'Dil seçimi, ekran okuyucu', tr: 'Dil', nl: 'Taal', fr: 'Langue', en: 'Language' },
  signIn: { where: 'Üst menü', tr: 'Üye girişi', nl: 'Inloggen', fr: 'Connexion', en: 'Sign in' },
  join: { where: 'Üst menüdeki sarı düğme', tr: 'Üye ol', nl: 'Word lid', fr: 'Devenir membre', en: 'Join' },
  notTranslated: { where: 'Çevirisi olmayan sayfa', tr: 'Bu sayfa henüz çevrilmedi.', nl: 'Deze pagina is nog niet vertaald. Je leest de Turkse tekst.', fr: 'Cette page n’est pas encore traduite. Vous lisez le texte turc.', en: 'This page is not translated yet. You are reading the Turkish text.' },
  notFoundTitle: { where: 'Sayfa bulunamadı', tr: 'Sayfa bulunamadı', nl: 'Pagina niet gevonden', fr: 'Page introuvable', en: 'Page not found' },
  notFoundText: { where: 'Sayfa bulunamadı', tr: 'Bu adreste bir sayfa yok.', nl: 'Op dit adres staat geen pagina.', fr: 'Il n’y a pas de page à cette adresse.', en: 'There is no page at this address.' },
  home: { where: 'Sayfa bulunamadı', tr: 'Ana sayfaya dön', nl: 'Naar de startpagina', fr: 'Retour à l’accueil', en: 'Back to the home page' },
  payTitle: { where: PAY, tr: 'Aidat ödemesi', nl: 'Lidgeld betalen', fr: 'Payer la cotisation', en: 'Pay your membership fee' },
  payAmount: { where: PAY, tr: 'Tutar', nl: 'Bedrag', fr: 'Montant', en: 'Amount' },
  payHolder: { where: PAY, tr: 'Hesap sahibi', nl: 'Naam van de rekening', fr: 'Titulaire du compte', en: 'Account holder' },
  payAccount: { where: PAY, tr: 'IBAN', nl: 'IBAN', fr: 'IBAN', en: 'IBAN' },
  payReference: { where: PAY, tr: 'Yapılandırılmış açıklama', nl: 'Gestructureerde mededeling', fr: 'Communication structurée', en: 'Structured reference' },
  payReferenceHint: { where: PAY, tr: 'Bu açıklamayı aynen kullan. Ödemenin sana ait olduğunu bundan anlıyoruz.', nl: 'Gebruik precies deze mededeling. Zo weten we dat de betaling van jou is.', fr: 'Utilisez exactement cette communication. C’est ainsi que nous savons que le paiement vient de vous.', en: 'Use exactly this reference. It tells us that the payment is yours.' },
  payScan: { where: PAY, tr: 'Bu kodu banka uygulamanla tara. Bilgiler kendiliğinden dolar.', nl: 'Scan deze code met je bankapp. Alles wordt vanzelf ingevuld.', fr: 'Scannez ce code avec votre application bancaire. Tout se remplit automatiquement.', en: 'Scan this code with your banking app. Everything is filled in for you.' },
  payOnPhone: { where: PAY, tr: 'Banka uygulaman bu telefonda mı? Bilgileri kopyalayıp uygulamaya yapıştır.', nl: 'Staat je bankapp op deze telefoon? Kopieer de gegevens en plak ze in de app.', fr: 'Votre application bancaire est sur ce téléphone ? Copiez les données et collez-les dans l’application.', en: 'Is your banking app on this phone? Copy the details and paste them into the app.' },
  payCode: { where: PAY, tr: 'Banka uygulaması için QR kodu', nl: 'QR-code voor je bankapp', fr: 'Code QR pour votre application bancaire', en: 'QR code for your banking app' },
  payCopy: { where: PAY, tr: 'Kopyala', nl: 'Kopieer', fr: 'Copier', en: 'Copy' },
  payCopied: { where: PAY, tr: 'Kopyalandı', nl: 'Gekopieerd', fr: 'Copié', en: 'Copied' },
  payReceived: { where: PAY, tr: '{tutar} aldık. Kalan tutarı görüyorsun.', nl: 'We ontvingen al {tutar}. Je ziet het bedrag dat nog openstaat.', fr: 'Nous avons déjà reçu {tutar}. Vous voyez le montant restant.', en: 'We already received {tutar}. You see the amount that is left.' },
  payWarnFirst: { where: PAY, tr: 'Üyeliğin ve üyelik hakların, ödemen onaylandıktan sonra başlar.', nl: 'Je lidmaatschap en je rechten als lid beginnen pas nadat je betaling bevestigd is.', fr: 'Votre adhésion et vos droits de membre ne commencent qu’après la confirmation de votre paiement.', en: 'Your membership and your rights as a member start only after your payment is confirmed.' },
  payWarnEnds: { where: PAY, tr: 'Üyeliğin {tarih} tarihinde bitiyor. O güne kadar ödemezsen üyeliğin ve üyelikten doğan tüm hakların kendiliğinden sona erer. Üyeliğini yenileyene kadar derneğin hiçbir hizmetinden yararlanamazsın.', nl: 'Je lidmaatschap eindigt op {tarih}. Betaal je niet ten laatste op die dag, dan stoppen je lidmaatschap en al je rechten als lid vanzelf. Tot je verlengt, kun je van niets van de vereniging gebruikmaken.', fr: 'Votre adhésion se termine le {tarih}. Si vous ne payez pas au plus tard ce jour-là, votre adhésion et tous vos droits de membre prennent fin automatiquement. Tant que vous ne renouvelez pas, vous ne pouvez profiter d’aucun service de l’association.', en: 'Your membership ends on {tarih}. If you do not pay by that day, your membership and all your rights as a member end by themselves. Until you renew, you cannot use anything the association offers.' },
  payWarnEnded: { where: PAY, tr: 'Üyeliğin {tarih} tarihinde sona erdi. Ödemen onaylanana kadar üyelik hakların yok ve derneğin hiçbir hizmetinden yararlanamazsın. Üye numaran değişmez.', nl: 'Je lidmaatschap is geëindigd op {tarih}. Tot je betaling bevestigd is, heb je geen rechten als lid en kun je van niets van de vereniging gebruikmaken. Je lidnummer blijft hetzelfde.', fr: 'Votre adhésion s’est terminée le {tarih}. Tant que votre paiement n’est pas confirmé, vous n’avez plus de droits de membre et ne pouvez profiter d’aucun service de l’association. Votre numéro de membre ne change pas.', en: 'Your membership ended on {tarih}. Until your payment is confirmed you have no rights as a member and cannot use anything the association offers. Your member number stays the same.' },
  payWait: { where: PAY, tr: 'Yönetim ödemeleri banka hesabında elle kontrol eder. Bu yüzden onay birkaç gün sürebilir. Ödemen onaylanınca bu sayfada görürsün.', nl: 'Het bestuur kijkt de betalingen met de hand na. De bevestiging kan daarom enkele dagen duren. Daarna zie je het op deze pagina.', fr: 'Le comité vérifie les paiements à la main. La confirmation peut donc prendre quelques jours. Vous la verrez ensuite sur cette page.', en: 'The board checks payments by hand, so confirmation can take a few days. After that you will see it on this page.' },
  payCash: { where: PAY, tr: 'Nakit ödemek istersen parayı yönetimden birine elden verebilirsin.', nl: 'Wil je cash betalen? Geef het geld dan aan iemand van het bestuur.', fr: 'Vous préférez payer en espèces ? Remettez l’argent à un membre du comité.', en: 'Would you rather pay in cash? Hand the money to someone on the board.' },
  payDone: { where: PAY, tr: 'Aidatın ödendi', nl: 'Je lidgeld is betaald', fr: 'Votre cotisation est payée', en: 'Your fee is paid' },
  payDoneText: { where: PAY, tr: 'Üyeliğin {tarih} tarihine kadar geçerli.', nl: 'Je lidmaatschap is geldig tot en met {tarih}.', fr: 'Votre adhésion est valable jusqu’au {tarih} inclus.', en: 'Your membership is valid up to and including {tarih}.' },
  payExempt: { where: PAY, tr: 'Çocuk üyeler aidat ödemez. Yapman gereken bir şey yok.', nl: 'Kinderen betalen geen lidgeld. Je hoeft niets te doen.', fr: 'Les enfants ne paient pas de cotisation. Vous n’avez rien à faire.', en: 'Children pay no fee. There is nothing you need to do.' },
  payNotReady: { where: PAY, tr: 'Ödeme bilgileri henüz hazır değil. Lütfen daha sonra tekrar bak veya yönetime sor.', nl: 'De betaalgegevens zijn nog niet klaar. Kijk later nog eens of vraag het aan het bestuur.', fr: 'Les informations de paiement ne sont pas encore prêtes. Revenez plus tard ou demandez au comité.', en: 'The payment details are not ready yet. Please come back later or ask the board.' },
} satisfies Record<string, Text>;

export type TextKey = keyof typeof TEXTS;
export const TEXT_KEYS = Object.keys(TEXTS) as TextKey[];
export type Texts = Record<TextKey, string>;
