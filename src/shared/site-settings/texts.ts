import type { Language } from '@/shared/languages/languages';

export type Text = Record<Language, string> & { where: string };

const PAY = 'Ödeme sayfası';
const SIGN_IN = 'Üye girişi';
const MEMBER = 'Üye sayfaları';
/** Long lists of texts that belong together. Folded in the CMS. */
export const TEXT_GROUPS: readonly string[] = [PAY, SIGN_IN, MEMBER];

/**
 * Every fixed text of the site. The board can change them in the CMS; until then these apply.
 * Dutch, French and English are drafts until someone marks them as checked there.
 * {tarih}, {tutar} and {ad} are filled in with the date, the amount and the first name.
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
  payPeriod: { where: PAY, tr: 'Yeni üyelik dönemin: {tarih}', nl: 'Je nieuwe periode: {tarih}', fr: 'Votre nouvelle période : {tarih}', en: 'Your new period: {tarih}' },
  payPeriodLate: { where: PAY, tr: 'Ödediğin günden başlayarak 12 ay için.', nl: 'Voor 12 maanden vanaf de dag waarop je betaalt.', fr: 'Pour 12 mois à partir du jour de votre paiement.', en: 'For 12 months from the day you pay.' },
  payPeriodFirst: { where: PAY, tr: 'Ödemenin onaylandığı günden başlayarak 12 ay için.', nl: 'Voor 12 maanden vanaf de dag waarop je betaling bevestigd wordt.', fr: 'Pour 12 mois à partir du jour où votre paiement est confirmé.', en: 'For 12 months from the day your payment is confirmed.' },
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
  inTitle: { where: SIGN_IN, tr: 'Üye girişi', nl: 'Inloggen', fr: 'Connexion', en: 'Sign in' },
  inText: { where: SIGN_IN, tr: 'Parola gerekmez. E-posta adresini yaz, sana bir bağlantı ve 6 haneli bir kod gönderelim.', nl: 'Je hebt geen wachtwoord nodig. Vul je e-mailadres in en we sturen je een link en een code van 6 cijfers.', fr: 'Pas besoin de mot de passe. Indiquez votre adresse e-mail et nous vous envoyons un lien et un code à 6 chiffres.', en: 'You need no password. Enter your email address and we send you a link and a 6-digit code.' },
  inEmail: { where: SIGN_IN, tr: 'E-posta', nl: 'E-mailadres', fr: 'Adresse e-mail', en: 'Email address' },
  inSend: { where: SIGN_IN, tr: 'Kod gönder', nl: 'Stuur mij een code', fr: 'Envoyez-moi un code', en: 'Send me a code' },
  inCodeTitle: { where: SIGN_IN, tr: 'Kodu yaz', nl: 'Vul de code in', fr: 'Saisissez le code', en: 'Enter the code' },
  inCodeText: { where: SIGN_IN, tr: 'Bu adresle bir üye hesabı varsa az önce bir bağlantı ve kod gönderdik. İkisi de 15 dakika geçerlidir.', nl: 'Hoort dit adres bij een ledenaccount, dan stuurden we net een link en een code. Ze werken allebei 15 minuten.', fr: 'Si cette adresse correspond à un compte de membre, nous venons d’envoyer un lien et un code. Ils sont valables 15 minutes.', en: 'If this address belongs to a member account, we just sent a link and a code. Both work for 15 minutes.' },
  inCode: { where: SIGN_IN, tr: '6 haneli kod', nl: 'Code van 6 cijfers', fr: 'Code à 6 chiffres', en: '6-digit code' },
  inButton: { where: SIGN_IN, tr: 'Giriş yap', nl: 'Inloggen', fr: 'Se connecter', en: 'Sign in' },
  inNoMail: { where: SIGN_IN, tr: 'Mesaj gelmedi mi? Birkaç dakika bekle ve istenmeyen postalara bak. Hesabın yoksa veya adresin değiştiyse yönetime sor.', nl: 'Geen mail gekregen? Wacht enkele minuten en kijk bij je ongewenste mail. Heb je geen account of een ander adres? Vraag het aan het bestuur.', fr: 'Pas de message ? Attendez quelques minutes et vérifiez vos courriers indésirables. Pas de compte ou une autre adresse ? Demandez au comité.', en: 'No mail? Wait a few minutes and check your spam folder. No account, or a different address now? Ask the board.' },
  inAgain: { where: SIGN_IN, tr: 'Yeni kod iste', nl: 'Vraag een nieuwe code', fr: 'Demander un nouveau code', en: 'Ask for a new code' },
  inLinkText: { where: SIGN_IN, tr: 'Bu cihazda giriş yapmak için düğmeye bas. Yaklaşık 6 ay girişin açık kalır.', nl: 'Druk op de knop om op dit toestel in te loggen. Je blijft ongeveer 6 maanden ingelogd.', fr: 'Appuyez sur le bouton pour vous connecter sur cet appareil. Vous restez connecté environ 6 mois.', en: 'Press the button to sign in on this device. You stay signed in for about 6 months.' },
  inBadEmail: { where: SIGN_IN, tr: 'Geçerli bir e-posta adresi yaz.', nl: 'Vul een geldig e-mailadres in.', fr: 'Indiquez une adresse e-mail valable.', en: 'Enter a valid email address.' },
  inTooMany: { where: SIGN_IN, tr: 'Çok fazla kod istendi. Yarın tekrar dene veya yönetime sor.', nl: 'Er zijn te veel codes gevraagd. Probeer het morgen opnieuw of vraag het aan het bestuur.', fr: 'Trop de codes ont été demandés. Réessayez demain ou demandez au comité.', en: 'Too many codes were asked for. Try again tomorrow or ask the board.' },
  inWrong: { where: SIGN_IN, tr: 'Kod hatalı. Tekrar dene.', nl: 'De code klopt niet. Probeer opnieuw.', fr: 'Le code est incorrect. Réessayez.', en: 'The code is not right. Try again.' },
  inExpired: { where: SIGN_IN, tr: 'Bu kod veya bağlantı artık geçerli değil. Yenisini iste.', nl: 'Deze code of link werkt niet meer. Vraag een nieuwe.', fr: 'Ce code ou ce lien n’est plus valable. Demandez-en un nouveau.', en: 'This code or link no longer works. Ask for a new one.' },
  inWait: { where: SIGN_IN, tr: 'Bekle…', nl: 'Even geduld…', fr: 'Un instant…', en: 'One moment…' },
  meHello: { where: MEMBER, tr: 'Merhaba {ad}', nl: 'Dag {ad}', fr: 'Bonjour {ad}', en: 'Hello {ad}' },
  meMenu: { where: MEMBER, tr: 'Üye sayfaları', nl: 'Ledenpagina’s', fr: 'Pages des membres', en: 'Member pages' },
  meOverview: { where: MEMBER, tr: 'Genel bakış', nl: 'Overzicht', fr: 'Aperçu', en: 'Overview' },
  meAccount: { where: MEMBER, tr: 'Hesabım', nl: 'Mijn account', fr: 'Mon compte', en: 'My account' },
  meOut: { where: MEMBER, tr: 'Çıkış yap', nl: 'Uitloggen', fr: 'Se déconnecter', en: 'Sign out' },
  meNumber: { where: MEMBER, tr: 'Üye numarası', nl: 'Lidnummer', fr: 'Numéro de membre', en: 'Member number' },
  meNoNumber: { where: MEMBER, tr: 'İlk ödemen onaylanınca verilir', nl: 'Krijg je na je eerste betaling', fr: 'Attribué après votre premier paiement', en: 'Given after your first payment' },
  meStatus: { where: MEMBER, tr: 'Üyelik', nl: 'Lidmaatschap', fr: 'Adhésion', en: 'Membership' },
  meActive: { where: MEMBER, tr: 'Aktif', nl: 'Actief', fr: 'Active', en: 'Active' },
  meLapsed: { where: MEMBER, tr: 'Sona erdi', nl: 'Beëindigd', fr: 'Terminée', en: 'Ended' },
  meAwaiting: { where: MEMBER, tr: 'Ödeme bekliyor', nl: 'Wacht op betaling', fr: 'En attente de paiement', en: 'Waiting for payment' },
  meValid: { where: MEMBER, tr: 'Geçerlilik sonu', nl: 'Geldig tot en met', fr: 'Valable jusqu’au', en: 'Valid until' },
  mePay: { where: MEMBER, tr: 'Ödeme bilgilerini aç', nl: 'Bekijk hoe je betaalt', fr: 'Voir comment payer', en: 'See how to pay' },
  meEmail: { where: MEMBER, tr: 'E-posta adresin', nl: 'Je e-mailadres', fr: 'Votre adresse e-mail', en: 'Your email address' },
  meEmailText: { where: MEMBER, tr: 'Giriş kodlarını bu adrese gönderiyoruz.', nl: 'Naar dit adres sturen we je codes om in te loggen.', fr: 'Nous envoyons vos codes de connexion à cette adresse.', en: 'We send your sign-in codes to this address.' },
  meNewEmail: { where: MEMBER, tr: 'Yeni e-posta adresi', nl: 'Nieuw e-mailadres', fr: 'Nouvelle adresse e-mail', en: 'New email address' },
  meChange: { where: MEMBER, tr: 'Adresi değiştir', nl: 'Adres wijzigen', fr: 'Modifier l’adresse', en: 'Change address' },
  meSent: { where: MEMBER, tr: 'Yeni adresine bir bağlantı gönderdik. O bağlantıyı açıp onaylayana kadar eski adresin geçerli.', nl: 'We stuurden een link naar je nieuwe adres. Tot je die opent en bevestigt, blijft je oude adres gelden.', fr: 'Nous avons envoyé un lien à votre nouvelle adresse. L’ancienne reste valable jusqu’à votre confirmation.', en: 'We sent a link to your new address. Your old address stays in use until you open it and confirm.' },
  meConfirmTitle: { where: MEMBER, tr: 'Yeni adresini onayla', nl: 'Bevestig je nieuwe adres', fr: 'Confirmez votre nouvelle adresse', en: 'Confirm your new address' },
  meConfirmText: { where: MEMBER, tr: 'Düğmeye bastığında üye hesabın bundan sonra bu adresi kullanır.', nl: 'Na een druk op de knop gebruikt je ledenaccount voortaan dit adres.', fr: 'Après avoir appuyé sur le bouton, votre compte de membre utilisera cette adresse.', en: 'Once you press the button, your member account uses this address.' },
  meConfirm: { where: MEMBER, tr: 'Onayla', nl: 'Bevestigen', fr: 'Confirmer', en: 'Confirm' },
  meConfirmed: { where: MEMBER, tr: 'Yeni adresin kaydedildi.', nl: 'Je nieuwe adres is opgeslagen.', fr: 'Votre nouvelle adresse est enregistrée.', en: 'Your new address is saved.' },
  meTaken: { where: MEMBER, tr: 'Bu adres başka bir üye hesabında kullanılıyor. Her hesap için ayrı bir adres gerekir. Başka bir adres seç.', nl: 'Dit adres hoort al bij een ander ledenaccount. Elk account heeft een eigen adres nodig. Kies een ander adres.', fr: 'Cette adresse appartient déjà à un autre compte de membre. Chaque compte a besoin de sa propre adresse. Choisissez-en une autre.', en: 'This address already belongs to another member account. Every account needs its own address. Choose another one.' },
  meDevices: { where: MEMBER, tr: 'Giriş yaptığın cihazlar', nl: 'Toestellen waarop je ingelogd bent', fr: 'Appareils connectés', en: 'Devices you are signed in on' },
  meThisDevice: { where: MEMBER, tr: 'Bu cihaz', nl: 'Dit toestel', fr: 'Cet appareil', en: 'This device' },
  meUnknownDevice: { where: MEMBER, tr: 'Bilinmeyen cihaz', nl: 'Onbekend toestel', fr: 'Appareil inconnu', en: 'Unknown device' },
  meLastSeen: { where: MEMBER, tr: 'Son ziyaret: {tarih}', nl: 'Laatste bezoek: {tarih}', fr: 'Dernière visite : {tarih}', en: 'Last visit: {tarih}' },
  meOutAll: { where: MEMBER, tr: 'Bütün cihazlardan çıkış yap', nl: 'Op alle toestellen uitloggen', fr: 'Se déconnecter de tous les appareils', en: 'Sign out on all devices' },
} satisfies Record<string, Text>;

export type TextKey = keyof typeof TEXTS;
export const TEXT_KEYS = Object.keys(TEXTS) as TextKey[];
export type Texts = Record<TextKey, string>;
