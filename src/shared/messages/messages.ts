import type { Language } from '@/shared/languages/languages';

// Every automatic message. The board changes the words in the CMS; until then these apply.
// Dutch, French and English are drafts until someone marks them as checked there.

/** What can stand between braces, with an example for the preview. Never identity data or a birth date (A9). */
export const PLACEHOLDERS = {
  ad: { label: 'Kişinin adı', example: 'Deniz' },
  aday: { label: 'Adayın adı', example: 'Işıl Deneme' },
  baglanti: { label: 'Kişiye özel bağlantı', example: 'https://fenerbahcebelgium.be/tr/ornek' },
  kod: { label: 'Kod', example: '190719' },
  no: { label: 'Üye numarası', example: 'BFBD12' },
  tutar: { label: 'Tutar', example: '50 €' },
  tarih: { label: 'Tarih', example: '31.12.2027' },
  kisi: { label: 'Değişikliği yapan', example: 'Deniz Örnek' },
  sahip: { label: 'Hesap sahibi', example: 'BELCIKA FENERBAHCELILER DERNEGI ASBL' },
  iban: { label: 'IBAN', example: 'BE68 5390 0754 7034' },
  aile: { label: 'Aile üyesinin adı', example: 'Deniz Örnek' },
  sure: { label: 'Geçerlilik süresi', example: '1 saat' },
  mac: { label: 'Maç', example: 'Fenerbahçe - Örnekspor' },
  etkinlik: { label: 'Etkinlik', example: 'Yaz buluşması' },
} as const;
export type Placeholder = keyof typeof PLACEHOLDERS;

type Words = { subject: string; text: string };
type Definition = {
  name: string;
  when: string;
  uses: readonly Placeholder[];
  /** Without these the message is useless, so the text cannot be saved without them. */
  needs: readonly Placeholder[];
} & ({ words: Record<Language, Words> } | { board: Words });

const words = (tr: [string, string], nl: [string, string], fr: [string, string], en: [string, string]) => {
  const [a, b, c, d] = [tr, nl, fr, en].map(([subject, text]) => ({ subject, text }));
  return { tr: a, nl: b, fr: c, en: d };
};

export const MESSAGES = {
  applicationReceived: {
    name: 'Başvuru alındı', when: 'Biri üyelik başvurusunu gönderdiğinde', uses: ['ad'], needs: [],
    words: words(
      ['Başvurunu aldık', 'Merhaba {ad},\n\nÜyelik başvurunu aldık. Yönetim bilgilerini ve referanslarını kontrol edecek. Bu birkaç gün sürebilir. Sonucu e-posta ile bildireceğiz.\n\nŞimdi ödeme yapman gerekmiyor.\n\nBu başvuruyu sen yapmadıysan bize haber ver.'],
      ['We hebben je aanvraag ontvangen', 'Dag {ad},\n\nWe hebben je aanvraag om lid te worden ontvangen. Het bestuur kijkt je gegevens en je referenties na. Dat kan enkele dagen duren. Je krijgt het antwoord per e-mail.\n\nJe hoeft nu nog niets te betalen.\n\nHeb jij deze aanvraag niet gedaan? Laat het ons dan weten.'],
      ['Nous avons reçu votre demande', 'Bonjour {ad},\n\nNous avons reçu votre demande d’adhésion. Le comité vérifie vos données et vos références. Cela peut prendre quelques jours. Vous recevrez la réponse par e-mail.\n\nVous ne devez rien payer pour le moment.\n\nVous n’avez pas fait cette demande ? Prévenez-nous.'],
      ['We received your application', 'Hello {ad},\n\nWe received your application to join. The board checks your details and your references. This can take a few days. You will get the answer by email.\n\nYou do not have to pay anything now.\n\nWas this not you? Please let us know.'],
    ),
  },
  referenceRequest: {
    name: 'Referans isteği', when: 'Bir aday bu üyeyi referans gösterdiğinde', uses: ['ad', 'aday', 'baglanti'], needs: ['baglanti'],
    words: words(
      ['{aday} seni referans gösterdi', 'Merhaba {ad},\n\n{aday} üyelik başvurusunda seni referans gösterdi. Bu kişiyi tanıyor musun? Buradan yanıtla:\n{baglanti}'],
      ['{aday} gaf jou op als referentie', 'Dag {ad},\n\n{aday} gaf jou op als referentie bij de aanvraag om lid te worden. Ken je deze persoon? Antwoord hier:\n{baglanti}'],
      ['{aday} vous a cité comme référence', 'Bonjour {ad},\n\n{aday} vous a cité comme référence dans sa demande d’adhésion. Connaissez-vous cette personne ? Répondez ici :\n{baglanti}'],
      ['{aday} named you as a reference', 'Hello {ad},\n\n{aday} named you as a reference when applying to join. Do you know this person? Answer here:\n{baglanti}'],
    ),
  },
  newReference: {
    name: 'Yeni referans gerekli', when: 'Adayın bir referansı bulunamadığında', uses: ['ad', 'baglanti'], needs: ['baglanti'],
    words: words(
      ['Yeni bir referans gerekli', 'Merhaba {ad},\n\nBir referansını bağlayamadık. Bağlantıyı aç ve başka bir üye yaz:\n{baglanti}'],
      ['We hebben een andere referentie nodig', 'Dag {ad},\n\nWe konden een referentie niet koppelen. Open de link en geef een ander lid op:\n{baglanti}'],
      ['Une autre référence est nécessaire', 'Bonjour {ad},\n\nNous n’avons pas pu retrouver l’une de vos références. Ouvrez le lien et indiquez un autre membre :\n{baglanti}'],
      ['We need another reference', 'Hello {ad},\n\nWe could not find one of your references. Open the link and name another member:\n{baglanti}'],
    ),
  },
  missingInformation: {
    name: 'Eksik bilgi', when: 'Yönetim başvuruda eksik bilgi istediğinde', uses: ['ad', 'baglanti'], needs: ['baglanti'],
    words: words(
      ['Başvurunda eksik bilgi var', 'Merhaba {ad},\n\nBaşvurunda eksik bilgi var. Buradan tamamlayabilirsin:\n{baglanti}'],
      ['Er ontbreekt nog iets in je aanvraag', 'Dag {ad},\n\nEr ontbreekt nog informatie in je aanvraag. Vul ze hier aan:\n{baglanti}'],
      ['Votre demande est incomplète', 'Bonjour {ad},\n\nIl manque des informations dans votre demande. Complétez-la ici :\n{baglanti}'],
      ['Something is missing in your application', 'Hello {ad},\n\nSome information is missing in your application. Complete it here:\n{baglanti}'],
    ),
  },
  approved: {
    name: 'Başvuru onaylandı, ödeme', when: 'Başvuru onaylandığında', uses: ['ad', 'tutar', 'kod', 'baglanti'], needs: ['tutar', 'kod'],
    words: words(
      ['Başvurun onaylandı', 'Merhaba {ad},\n\nBaşvurun onaylandı. Üyeliğin, {tutar} aidatı ödediğinde başlar.\n\nÖdeme açıklaması: {kod}\nÖdeme bilgileri: {baglanti}'],
      ['Je aanvraag is goedgekeurd', 'Dag {ad},\n\nJe aanvraag is goedgekeurd. Je lidmaatschap start zodra je het lidgeld van {tutar} betaalt.\n\nMededeling: {kod}\nBetaalgegevens: {baglanti}'],
      ['Votre demande est acceptée', 'Bonjour {ad},\n\nVotre demande est acceptée. Votre adhésion commence dès le paiement de la cotisation de {tutar}.\n\nCommunication : {kod}\nInformations de paiement : {baglanti}'],
      ['Your application is approved', 'Hello {ad},\n\nYour application is approved. Your membership starts once you pay the fee of {tutar}.\n\nPayment reference: {kod}\nPayment details: {baglanti}'],
    ),
  },
  welcome: {
    name: 'Hoş geldin', when: 'İlk ödeme alındığında', uses: ['ad', 'no', 'baglanti'], needs: [],
    words: words(
      ['Hoş geldin {ad}!', 'Hoş geldin {ad}!\n\nÖdemeni aldık, artık üyesin. Üye numaran {no}.\n\nÜye sayfana bu e-posta adresiyle girersin, parola gerekmez:\n{baglanti}'],
      ['Welkom {ad}!', 'Welkom {ad}!\n\nWe hebben je betaling ontvangen, je bent nu lid. Je lidnummer is {no}.\n\nOp je ledenpagina log je in met dit e-mailadres, zonder wachtwoord:\n{baglanti}'],
      ['Bienvenue {ad} !', 'Bienvenue {ad} !\n\nNous avons reçu votre paiement, vous êtes maintenant membre. Votre numéro de membre est {no}.\n\nConnectez-vous à votre page de membre avec cette adresse e-mail, sans mot de passe :\n{baglanti}'],
      ['Welcome {ad}!', 'Welcome {ad}!\n\nWe received your payment, so you are now a member. Your member number is {no}.\n\nSign in to your member page with this email address, no password needed:\n{baglanti}'],
    ),
  },
  rejected: {
    name: 'Başvuru reddedildi', when: 'Başvuru kabul edilmediğinde', uses: ['ad'], needs: [],
    words: words(
      ['Başvurun hakkında', 'Merhaba {ad},\n\nBaşvurunu şu an kabul edemiyoruz. Soruların varsa yönetimle iletişime geçebilirsin.'],
      ['Over je aanvraag', 'Dag {ad},\n\nWe kunnen je aanvraag nu niet aanvaarden. Heb je vragen, neem dan contact op met het bestuur.'],
      ['À propos de votre demande', 'Bonjour {ad},\n\nNous ne pouvons pas accepter votre demande pour le moment. Pour toute question, contactez le comité.'],
      ['About your application', 'Hello {ad},\n\nWe cannot accept your application at the moment. If you have questions, please contact the board.'],
    ),
  },
  reminder: {
    name: 'Üyelik hatırlatması', when: 'Üyelik bitmeden önce', uses: ['ad', 'tarih', 'tutar', 'baglanti'], needs: ['tarih', 'baglanti'],
    words: words(
      ['Üyeliğin {tarih} tarihinde bitiyor', 'Merhaba {ad},\n\nÜyeliğin {tarih} tarihinde bitiyor. O güne kadar ödemezsen üyeliğin ve üyelikten doğan tüm hakların kendiliğinden sona erer. Üyeliğini yenileyene kadar derneğin hiçbir hizmetinden yararlanamazsın.\n\nYenilemek için aidat: {tutar}\nÖdeme bilgileri ve QR kodu:\n{baglanti}\n\nÖdediysen yapman gereken bir şey yok. Onay birkaç gün sürebilir.'],
      ['Je lidmaatschap eindigt op {tarih}', 'Dag {ad},\n\nJe lidmaatschap eindigt op {tarih}. Betaal je niet ten laatste op die dag, dan stoppen je lidmaatschap en al je rechten als lid vanzelf. Tot je verlengt, kun je van niets van de vereniging gebruikmaken.\n\nVerlengen kost {tutar}.\nBetaalgegevens en QR-code:\n{baglanti}\n\nHeb je al betaald? Dan hoef je niets te doen. De bevestiging kan enkele dagen duren.'],
      ['Votre adhésion se termine le {tarih}', 'Bonjour {ad},\n\nVotre adhésion se termine le {tarih}. Sans paiement au plus tard ce jour-là, votre adhésion et tous vos droits de membre prennent fin automatiquement. Jusqu’au renouvellement, vous ne pouvez plus profiter de rien de l’association.\n\nLe renouvellement coûte {tutar}.\nInformations de paiement et code QR :\n{baglanti}\n\nVous avez déjà payé ? Vous n’avez rien à faire. La confirmation peut prendre quelques jours.'],
      ['Your membership ends on {tarih}', 'Hello {ad},\n\nYour membership ends on {tarih}. If you do not pay by that day, your membership and all your rights as a member end by themselves. Until you renew, you cannot use anything of the association.\n\nRenewing costs {tutar}.\nPayment details and QR code:\n{baglanti}\n\nAlready paid? There is nothing you need to do. Confirmation can take a few days.'],
    ),
  },
  renewed: {
    name: 'Üyelik yenilendi', when: 'Yenileme ödemesi alındığında', uses: ['ad', 'tarih'], needs: [],
    words: words(
      ['Üyeliğin yenilendi', 'Teşekkürler {ad},\n\nÜyeliğin {tarih} tarihine kadar geçerli.'],
      ['Je lidmaatschap is verlengd', 'Bedankt {ad},\n\nJe bent lid tot en met {tarih}.'],
      ['Votre adhésion est renouvelée', 'Merci {ad},\n\nVotre adhésion est valable jusqu’au {tarih}.'],
      ['Your membership is renewed', 'Thank you {ad},\n\nYour membership is valid until {tarih}.'],
    ),
  },
  activation: {
    name: 'Üye hesabını aç', when: 'Yönetim mevcut bir üyeye hesabını açması için WhatsApp ile yazdığında', uses: ['ad', 'baglanti'], needs: ['baglanti'],
    words: words(
      ['Üye hesabını aç', 'Merhaba {ad},\n\nBelçika Fenerbahçeliler Derneği üye hesabın hazır. Bağlantıyı aç, e-posta adresini onayla ve eksik bilgilerini tamamla:\n{baglanti}\n\nBağlantı sana özeldir, başkasına gönderme. 60 gün geçerlidir.'],
      ['Open je ledenaccount', 'Dag {ad},\n\nJe ledenaccount bij Belçika Fenerbahçeliler Derneği staat klaar. Open de link, bevestig je e-mailadres en vul aan wat nog ontbreekt:\n{baglanti}\n\nDeze link is persoonlijk, stuur hem niet door. Hij werkt 60 dagen.'],
      ['Ouvrez votre compte de membre', 'Bonjour {ad},\n\nVotre compte de membre chez Belçika Fenerbahçeliler Derneği est prêt. Ouvrez le lien, confirmez votre adresse e-mail et complétez vos données :\n{baglanti}\n\nCe lien est personnel, ne le transférez pas. Il est valable 60 jours.'],
      ['Open your member account', 'Hello {ad},\n\nYour member account at Belçika Fenerbahçeliler Derneği is ready. Open the link, confirm your email address and fill in what is missing:\n{baglanti}\n\nThis link is personal, do not pass it on. It works for 60 days.'],
    ),
  },
  activationCode: {
    name: 'Hesap açma kodu', when: 'Mevcut bir üye hesabını açarken e-posta adresini yazdığında', uses: ['ad', 'kod'], needs: ['kod'],
    words: words(
      ['Hesabını açma kodun: {kod}', 'Merhaba {ad},\n\nE-posta adresini onaylamak için bu kodu yaz: {kod}\n\nKod 15 dakika geçerlidir.\n\nBunu sen istemediysen bu mesajı yok say.'],
      ['Je code om je account te openen: {kod}', 'Dag {ad},\n\nTyp deze code om je e-mailadres te bevestigen: {kod}\n\nDe code werkt 15 minuten.\n\nHeb je dit niet zelf gevraagd, negeer dit bericht dan.'],
      ['Votre code pour ouvrir votre compte : {kod}', 'Bonjour {ad},\n\nSaisissez ce code pour confirmer votre adresse e-mail : {kod}\n\nLe code est valable 15 minutes.\n\nSi vous n’avez rien demandé, ignorez ce message.'],
      ['Your code to open your account: {kod}', 'Hello {ad},\n\nType this code to confirm your email address: {kod}\n\nThe code works for 15 minutes.\n\nIf you did not ask for this, ignore this message.'],
    ),
  },
  signIn: {
    name: 'Üye girişi', when: 'Bir üye giriş yapmak istediğinde', uses: ['kod', 'baglanti'], needs: ['kod', 'baglanti'],
    words: words(
      ['Giriş kodun: {kod}', 'Giriş yapmak için bağlantıyı aç:\n{baglanti}\n\nYa da bu kodu yaz: {kod}\n\nBağlantı ve kod 15 dakika geçerlidir.\n\nBunu sen istemediysen bu mesajı yok say.'],
      ['Je code om in te loggen: {kod}', 'Open de link om in te loggen:\n{baglanti}\n\nOf typ deze code: {kod}\n\nDe link en de code werken 15 minuten.\n\nHeb je dit niet zelf gevraagd, negeer dit bericht dan.'],
      ['Votre code de connexion : {kod}', 'Ouvrez le lien pour vous connecter :\n{baglanti}\n\nOu saisissez ce code : {kod}\n\nLe lien et le code sont valables 15 minutes.\n\nSi vous n’avez rien demandé, ignorez ce message.'],
      ['Your sign-in code: {kod}', 'Open the link to sign in:\n{baglanti}\n\nOr type this code: {kod}\n\nThe link and the code work for 15 minutes.\n\nIf you did not ask for this, ignore this message.'],
    ),
  },
  emailConfirm: {
    name: 'Yeni e-postayı onayla', when: 'Bir üye e-posta adresini değiştirmek istediğinde, yeni adrese', uses: ['ad', 'baglanti'], needs: ['baglanti'],
    words: words(
      ['Yeni e-posta adresini onayla', 'Merhaba {ad},\n\nÜye hesabında bundan sonra bu adresi kullanmak için bağlantıyı aç:\n{baglanti}\n\nBunu sen istemediysen bu mesajı yok say.'],
      ['Bevestig je nieuwe e-mailadres', 'Dag {ad},\n\nOpen de link om dit adres voortaan voor je ledenaccount te gebruiken:\n{baglanti}\n\nHeb je dit niet zelf gevraagd, negeer dit bericht dan.'],
      ['Confirmez votre nouvelle adresse e-mail', 'Bonjour {ad},\n\nOuvrez le lien pour utiliser désormais cette adresse pour votre compte de membre :\n{baglanti}\n\nSi vous n’avez rien demandé, ignorez ce message.'],
      ['Confirm your new email address', 'Hello {ad},\n\nOpen the link to use this address for your member account from now on:\n{baglanti}\n\nIf you did not ask for this, ignore this message.'],
    ),
  },
  emailChanged: {
    name: 'E-posta değişti', when: 'Bir üye e-posta adresini değiştirdiğinde, eski adrese', uses: ['ad'], needs: [],
    words: words(
      ['E-posta adresin değiştirildi', 'Merhaba {ad},\n\nÜye hesabının e-posta adresi değiştirildi. Bu adresle artık giriş yapılamaz.\n\nBunu sen yapmadıysan hemen yönetime haber ver.'],
      ['Je e-mailadres is gewijzigd', 'Dag {ad},\n\nHet e-mailadres van je ledenaccount is gewijzigd. Met dit adres kun je niet meer inloggen.\n\nHeb jij dit niet gedaan? Verwittig dan meteen het bestuur.'],
      ['Votre adresse e-mail a été modifiée', 'Bonjour {ad},\n\nL’adresse e-mail de votre compte de membre a été modifiée. Cette adresse ne permet plus de se connecter.\n\nCe n’était pas vous ? Prévenez immédiatement le comité.'],
      ['Your email address was changed', 'Hello {ad},\n\nThe email address of your member account was changed. You can no longer sign in with this address.\n\nWas this not you? Tell the board right away.'],
    ),
  },
  familyInvitation: {
    name: 'Aile daveti', when: 'Bir üye bu üyeyi ailesine eklemek istediğinde', uses: ['ad', 'aile', 'baglanti'], needs: ['baglanti'],
    words: words(
      ['{aile} seni ailesine eklemek istiyor', 'Merhaba {ad},\n\n{aile} seni üye sayfasında ailesine eklemek istiyor. Kabul edersen birbirinizin adını, fotoğrafını, üye numarasını ve üyelik durumunu görürsünüz. Başka bilgilerin görünmez.\n\nYanıtlamak için giriş yap:\n{baglanti}\n\nBu kişiyi tanımıyorsan bir şey yapman gerekmez.'],
      ['{aile} wil je toevoegen als gezinslid', 'Dag {ad},\n\n{aile} wil je op de ledenpagina toevoegen als gezinslid. Als je dat goedvindt, zien jullie elkaars naam, foto, lidnummer en lidmaatschap. Je andere gegevens blijven verborgen.\n\nLog in om te antwoorden:\n{baglanti}\n\nKen je deze persoon niet? Dan hoef je niets te doen.'],
      ['{aile} souhaite vous ajouter à sa famille', 'Bonjour {ad},\n\n{aile} souhaite vous ajouter à sa famille dans l’espace membre. Si vous acceptez, vous verrez l’un de l’autre le nom, la photo, le numéro de membre et le statut. Vos autres données restent cachées.\n\nConnectez-vous pour répondre :\n{baglanti}\n\nVous ne connaissez pas cette personne ? Vous ne devez rien faire.'],
      ['{aile} wants to add you as family', 'Hello {ad},\n\n{aile} wants to add you as family on the member pages. If you agree, you see each other’s name, photo, member number and membership status. Your other details stay hidden.\n\nSign in to answer:\n{baglanti}\n\nDo you not know this person? Then you do not have to do anything.'],
    ),
  },
  ticketGiven: {
    name: 'Bilet verildi', when: 'Üyeye bilet ayrıldığında', uses: ['ad', 'mac'], needs: ['mac'],
    words: words(
      ['{mac}: biletin ayrıldı', 'Harika haber {ad}!\n\n{mac} için biletin ayrıldı.'],
      ['{mac}: je hebt een ticket', 'Goed nieuws {ad}!\n\nJe hebt een ticket voor {mac}.'],
      ['{mac} : vous avez un billet', 'Bonne nouvelle {ad} !\n\nVous avez un billet pour {mac}.'],
      ['{mac}: you have a ticket', 'Good news {ad}!\n\nYou have a ticket for {mac}.'],
    ),
  },
  ticketReserve: {
    name: 'Bilet: yedek liste', when: 'Üye yedek listeye kaldığında', uses: ['ad', 'mac'], needs: ['mac'],
    words: words(
      ['{mac}: yedek listedesin', 'Merhaba {ad},\n\n{mac} için bu kez yedek listedesin. Sıradaki dağıtımda bu dikkate alınır.'],
      ['{mac}: je staat op de reservelijst', 'Dag {ad},\n\nVoor {mac} sta je deze keer op de reservelijst. Bij de volgende verdeling houden we daar rekening mee.'],
      ['{mac} : vous êtes sur la liste de réserve', 'Bonjour {ad},\n\nPour {mac}, vous êtes cette fois sur la liste de réserve. Nous en tiendrons compte lors de la prochaine répartition.'],
      ['{mac}: you are on the reserve list', 'Hello {ad},\n\nFor {mac} you are on the reserve list this time. We take that into account in the next round.'],
    ),
  },
  eventRegistration: {
    name: 'Etkinlik kaydı', when: 'Biri bir etkinliğe kaydolduğunda', uses: ['ad', 'etkinlik', 'tarih', 'baglanti'], needs: ['etkinlik'],
    words: words(
      ['{etkinlik}: yerin ayrıldı', 'Merhaba {ad},\n\n{etkinlik} için yerin ayrıldı. Tarih: {tarih}\n\nKapıda QR kodunu göster:\n{baglanti}'],
      ['{etkinlik}: je plaats is gereserveerd', 'Dag {ad},\n\nJe plaats voor {etkinlik} is gereserveerd. Datum: {tarih}\n\nToon je QR-code aan de deur:\n{baglanti}'],
      ['{etkinlik} : votre place est réservée', 'Bonjour {ad},\n\nVotre place pour {etkinlik} est réservée. Date : {tarih}\n\nMontrez votre code QR à l’entrée :\n{baglanti}'],
      ['{etkinlik}: your place is reserved', 'Hello {ad},\n\nYour place for {etkinlik} is reserved. Date: {tarih}\n\nShow your QR code at the door:\n{baglanti}'],
    ),
  },
  eventToPay: {
    name: 'Etkinlik kaydı, ödeme', when: 'Biri ücretli bir etkinliğe kaydolduğunda', uses: ['ad', 'etkinlik', 'tarih', 'tutar', 'baglanti'], needs: ['etkinlik', 'tutar', 'baglanti'],
    words: words(
      ['{etkinlik}: yerin ayrıldı', 'Merhaba {ad},\n\n{etkinlik} için yerin ayrıldı. Tarih: {tarih}\n\nTutar: {tutar}. Ödeme bilgileri ve QR kodun:\n{baglanti}'],
      ['{etkinlik}: je plaats is gereserveerd', 'Dag {ad},\n\nJe plaats voor {etkinlik} is gereserveerd. Datum: {tarih}\n\nTe betalen: {tutar}. De betaalgegevens en je QR-code:\n{baglanti}'],
      ['{etkinlik} : votre place est réservée', 'Bonjour {ad},\n\nVotre place pour {etkinlik} est réservée. Date : {tarih}\n\nÀ payer : {tutar}. Les informations de paiement et votre code QR :\n{baglanti}'],
      ['{etkinlik}: your place is reserved', 'Hello {ad},\n\nYour place for {etkinlik} is reserved. Date: {tarih}\n\nTo pay: {tutar}. Payment details and your QR code:\n{baglanti}'],
    ),
  },
  eventWaiting: {
    name: 'Etkinlik: yedek liste', when: 'Etkinlik doluyken biri yedek listeye yazıldığında', uses: ['ad', 'etkinlik', 'tarih', 'baglanti'], needs: ['etkinlik'],
    words: words(
      ['{etkinlik}: yedek listedesin', 'Merhaba {ad},\n\n{etkinlik} şu an dolu, bu yüzden yedek listedesin. Tarih: {tarih}\n\nYer açılırsa sana e-posta göndeririz. Vazgeçersen buradan haber ver:\n{baglanti}'],
      ['{etkinlik}: je staat op de wachtlijst', 'Dag {ad},\n\n{etkinlik} is nu volzet, dus je staat op de wachtlijst. Datum: {tarih}\n\nKomt er een plaats vrij, dan krijg je een e-mail. Kom je niet meer? Laat het hier weten:\n{baglanti}'],
      ['{etkinlik} : vous êtes sur la liste d’attente', 'Bonjour {ad},\n\n{etkinlik} est complet pour le moment, vous êtes donc sur la liste d’attente. Date : {tarih}\n\nSi une place se libère, vous recevrez un e-mail. Vous ne venez plus ? Dites-le ici :\n{baglanti}'],
      ['{etkinlik}: you are on the waiting list', 'Hello {ad},\n\n{etkinlik} is full right now, so you are on the waiting list. Date: {tarih}\n\nIf a place comes free, you will get an email. Not coming any more? Tell us here:\n{baglanti}'],
    ),
  },
  eventCancelled: {
    name: 'Etkinlik kaydı iptal', when: 'Bir etkinlik kaydı iptal edildiğinde', uses: ['ad', 'etkinlik', 'tarih'], needs: ['etkinlik'],
    words: words(
      ['{etkinlik}: kaydın iptal edildi', 'Merhaba {ad},\n\n{etkinlik} için kaydın iptal edildi. Tarih: {tarih}\n\nBunu sen yapmadıysan yönetime haber ver.'],
      ['{etkinlik}: je inschrijving is geannuleerd', 'Dag {ad},\n\nJe inschrijving voor {etkinlik} is geannuleerd. Datum: {tarih}\n\nHeb jij dit niet gedaan? Laat het het bestuur weten.'],
      ['{etkinlik} : votre inscription est annulée', 'Bonjour {ad},\n\nVotre inscription pour {etkinlik} est annulée. Date : {tarih}\n\nCe n’était pas vous ? Prévenez le comité.'],
      ['{etkinlik}: your registration is cancelled', 'Hello {ad},\n\nYour registration for {etkinlik} is cancelled. Date: {tarih}\n\nWas this not you? Please tell the board.'],
    ),
  },
  matchTimeChanged: {
    name: 'Maç saati değişti', when: 'Kayıtlı olunan bir maçın saati değiştiğinde', uses: ['ad', 'mac', 'tarih'], needs: ['mac', 'tarih'],
    words: words(
      ['{mac}: saat değişti', 'Merhaba {ad},\n\n{mac} maçının yeni zamanı: {tarih}'],
      ['{mac}: het uur is gewijzigd', 'Dag {ad},\n\nHet nieuwe tijdstip van {mac}: {tarih}'],
      ['{mac} : l’heure a changé', 'Bonjour {ad},\n\nLe nouvel horaire de {mac} : {tarih}'],
      ['{mac}: the time has changed', 'Hello {ad},\n\nThe new time of {mac}: {tarih}'],
    ),
  },
  boardCode: {
    name: 'Yönetim: giriş kodu', when: 'Bir yönetim kullanıcısı giriş yaparken', uses: ['kod'], needs: ['kod'],
    board: { subject: 'Giriş kodun: {kod}', text: 'Yönetim paneline giriş kodun: {kod}\n\nKod 10 dakika geçerlidir. Giriş yapmaya çalışan sen değilsen parolanı değiştir.' },
  },
  boardInvitation: {
    name: 'Yönetim: davet', when: 'Yeni bir yönetim kullanıcısı davet edildiğinde', uses: ['baglanti', 'sure'], needs: ['baglanti'],
    board: { subject: 'Yönetim paneline davet edildin', text: 'Belçika Fenerbahçeliler Derneği yönetim paneline davet edildin. Parolanı buradan belirle:\n\n{baglanti}\n\nBağlantı {sure} geçerlidir ve bir kez kullanılabilir.' },
  },
  boardPassword: {
    name: 'Yönetim: yeni parola', when: 'Parola unutulduğunda veya sıfırlandığında', uses: ['baglanti', 'sure'], needs: ['baglanti'],
    board: { subject: 'Parolanı yenile', text: 'Yeni parolanı buradan belirle:\n\n{baglanti}\n\nBağlantı {sure} geçerlidir ve bir kez kullanılabilir. Bunu sen istemediysen bu mesajı yok say.' },
  },
  accountChanged: {
    name: 'Yönetim: banka hesabı değişti', when: 'Üyelerin ödeme yaptığı hesap değiştirildiğinde, bütün yöneticilere', uses: ['kisi', 'sahip', 'iban', 'baglanti'], needs: ['kisi', 'iban'],
    board: { subject: 'Banka hesabı değiştirildi', text: 'Üyelerin aidat ödediği banka hesabı değiştirildi.\n\nDeğiştiren: {kisi}\nHesap sahibi: {sahip}\nIBAN: {iban}\n\nBunu beklemiyorsan hemen diğer yöneticilerle konuş ve hesabı kontrol et:\n{baglanti}' },
  },
} as const satisfies Record<string, Definition>;

export type Message = keyof typeof MESSAGES;
export const MESSAGE_KEYS = Object.keys(MESSAGES) as Message[];
export const definition = (message: Message): Definition => MESSAGES[message];
export const isMessage = (name: string): name is Message => Object.hasOwn(MESSAGES, name);
/** The messages to Board Users are in Turkish only, like the portal. */
export type BoardMessage = { [M in Message]: (typeof MESSAGES)[M] extends { board: Words } ? M : never }[Message];
export type MemberMessage = Exclude<Message, BoardMessage>;
/** Goes through the line of messages, so it is tried again when the mail service is down. A code or link to sign in never does. */
export type QueuedMessage = MemberMessage | 'accountChanged';
/** Holds a code or link someone waits for: sent at once and never kept. */
export type DirectMessage = 'signIn' | 'emailConfirm' | 'activationCode';
export const MEMBER_MESSAGES = MESSAGE_KEYS.filter((key): key is MemberMessage => !('board' in MESSAGES[key]));

export type Values<M extends Message> = Record<(typeof MESSAGES)[M]['uses'][number], string>;

export const firstWords = (message: Message, language: Language): Words => {
  const found = definition(message);
  return 'board' in found ? found.board : found.words[language];
};

const BETWEEN_BRACES = /\{([^{}]*)\}/g;

export const unknownIn = (message: Message, text: string) =>
  [...text.matchAll(BETWEEN_BRACES)].filter(([, name]) => !definition(message).uses.some((known) => known === name)).map(([whole]) => whole);

/** In one pass, so braces inside a value stay what they are. */
export const fill = (text: string, values: Partial<Record<string, string>>) =>
  text.replace(BETWEEN_BRACES, (whole, name: string) => (Object.hasOwn(values, name) ? values[name]! : whole));

export const examples = (message: Message) => Object.fromEntries(definition(message).uses.map((name) => [name, PLACEHOLDERS[name].example]));

/** For the CMS: true, or what is wrong. An empty field is fine, because then our first words come back. */
export function checkWords(message: Message, part: keyof Words, text: unknown): true | string {
  if (typeof text !== 'string' || !text.trim()) return true;
  const unknown = unknownIn(message, text);
  if (unknown.length) return `Bilinmeyen alan: ${unknown.join(', ')}. Kullanabileceklerin: ${definition(message).uses.map((name) => `{${name}}`).join(' ')}`;
  const missing = part === 'text' ? definition(message).needs.filter((name) => !text.includes(`{${name}}`)) : [];
  return missing.length ? `Bu mesaj ${missing.map((name) => `{${name}}`).join(' ve ')} olmadan işe yaramaz. Metne ekle.` : true;
}
