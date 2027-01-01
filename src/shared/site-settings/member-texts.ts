import type { Language } from '@/shared/languages/languages';

/** The words of the card, the membership and someone's own data. On a page of their own in the CMS, because one page holds fewer than 100 translated fields. */
export const MEMBER_TEXTS = {
  caTitle: { tr: 'QR kodum', nl: 'Mijn QR-code', fr: 'Mon code QR', en: 'My QR code' },
  caShow: { tr: 'QR kodumu göster', nl: 'Toon mijn QR-code', fr: 'Afficher mon code QR', en: 'Show my QR code' },
  caDoor: { tr: 'Kapıda bu kodu okut.', nl: 'Laat deze code scannen aan de ingang.', fr: 'Faites scanner ce code à l’entrée.', en: 'Have this code scanned at the door.' },
  caNoPhoto: { tr: 'Fotoğrafın henüz yok. Yönetime gönder, karta ekleyelim.', nl: 'Je foto ontbreekt nog. Stuur ze naar het bestuur, dan zetten we ze op je kaart.', fr: 'Votre photo manque encore. Envoyez-la au comité, nous l’ajouterons à votre carte.', en: 'Your photo is still missing. Send it to the board and we will add it to your card.' },
  caUntil: { tr: '{tarih} tarihine kadar geçerli', nl: 'Geldig tot en met {tarih}', fr: 'Valable jusqu’au {tarih}', en: 'Valid until {tarih}' },
  caEnded: { tr: 'Son günü: {tarih}', nl: 'Laatste dag: {tarih}', fr: 'Dernier jour : {tarih}', en: 'Last day: {tarih}' },
  caChecked: { tr: 'Kontrol: {saat}', nl: 'Gecontroleerd om {saat}', fr: 'Vérifié à {saat}', en: 'Checked at {saat}' },
  caChecking: { tr: 'Durum kontrol ediliyor…', nl: 'Status wordt gecontroleerd…', fr: 'Vérification du statut…', en: 'Checking status…' },
  caOffline: { tr: 'Bağlantı yok, durum kontrol edilemiyor', nl: 'Geen verbinding, status kan niet gecontroleerd worden', fr: 'Pas de connexion, le statut ne peut pas être vérifié', en: 'No connection, status cannot be checked' },
  caOfflineText: { tr: 'QR kodun yine de çalışır. Görevli, durumunu kendi telefonunda görür.', nl: 'Je QR-code werkt wel. Wie scant, ziet je status op de eigen telefoon.', fr: 'Votre code QR fonctionne quand même. La personne qui scanne voit votre statut sur son téléphone.', en: 'Your QR code still works. Whoever scans it sees your status on their own phone.' },
  caRetry: { tr: 'Yeniden dene', nl: 'Probeer opnieuw', fr: 'Réessayer', en: 'Try again' },
  caSame: { tr: 'Ödeyince aynı QR kodu yeniden geçerli olur.', nl: 'Na je betaling is dezelfde QR-code weer geldig.', fr: 'Après votre paiement, le même code QR est de nouveau valable.', en: 'Once you have paid, the same QR code is valid again.' },
  caHome: { tr: 'Kartını ana ekrana ekle', nl: 'Zet je kaart op je beginscherm', fr: 'Ajoutez votre carte à l’écran d’accueil', en: 'Put your card on your home screen' },
  caHomeIphone: { tr: 'iPhone: Paylaş düğmesine bas ve “Ana Ekrana Ekle”yi seç.', nl: 'iPhone: tik op de deelknop en kies “Zet op beginscherm”.', fr: 'iPhone : touchez le bouton Partager et choisissez « Sur l’écran d’accueil ».', en: 'iPhone: tap the share button and choose “Add to Home Screen”.' },
  caHomeAndroid: { tr: 'Android: tarayıcının menüsünü aç ve “Ana ekrana ekle”yi seç.', nl: 'Android: open het menu van je browser en kies “Toevoegen aan startscherm”.', fr: 'Android : ouvrez le menu du navigateur et choisissez « Ajouter à l’écran d’accueil ».', en: 'Android: open the menu of your browser and choose “Add to home screen”.' },
  caHomeSignIn: { tr: 'İlk açılışta bir kez daha giriş yapman gerekebilir.', nl: 'De eerste keer moet je misschien nog eens inloggen.', fr: 'La première fois, vous devrez peut-être vous reconnecter.', en: 'You may have to sign in once more the first time.' },
  caApp: { tr: 'BFBD üye kartı', nl: 'BFBD-ledenkaart', fr: 'Carte de membre BFBD', en: 'BFBD member card' },
  caPublicTitle: { tr: 'Bu bir üye kartı kodu', nl: 'Dit is de code van een ledenkaart', fr: 'C’est le code d’une carte de membre', en: 'This is the code of a member card' },
  caPublicText: { tr: 'Kodu yalnızca yönetim okuyabilir. Kimin kartı olduğunu burada göstermiyoruz.', nl: 'Alleen het bestuur kan de code lezen. Van wie de kaart is, tonen we hier niet.', fr: 'Seul le comité peut lire ce code. Nous n’indiquons pas ici à qui appartient la carte.', en: 'Only the board can read the code. We do not show here whose card it is.' },

  msPeriods: { tr: 'Üyelik dönemlerin', nl: 'Je lidmaatschapsperiodes', fr: 'Vos périodes d’adhésion', en: 'Your membership periods' },
  msNoPeriods: { tr: 'Henüz kayıtlı dönemin yok.', nl: 'Er is nog geen periode geregistreerd.', fr: 'Aucune période n’est encore enregistrée.', en: 'No period has been recorded yet.' },
  msPayments: { tr: 'Ödemelerin', nl: 'Je betalingen', fr: 'Vos paiements', en: 'Your payments' },
  msNoPayments: { tr: 'Henüz kayıtlı ödemen yok.', nl: 'Er is nog geen betaling geregistreerd.', fr: 'Aucun paiement n’est encore enregistré.', en: 'No payment has been recorded yet.' },
  msBank: { tr: 'Banka havalesi', nl: 'Overschrijving', fr: 'Virement', en: 'Bank transfer' },
  msCash: { tr: 'Nakit', nl: 'Contant', fr: 'Espèces', en: 'Cash' },
  msPart: { tr: 'Eksik ödeme', nl: 'Nog niet volledig betaald', fr: 'Paiement partiel', en: 'Partly paid' },
  msReversed: { tr: 'Geri alındı', nl: 'Teruggedraaid', fr: 'Annulé', en: 'Reversed' },
  msSupport: { tr: '{tutar} derneğe destek', nl: 'waarvan {tutar} steun aan de vereniging', fr: 'dont {tutar} de soutien à l’association', en: '{tutar} of it in support of the association' },
  msFee: { tr: 'Aidat türü', nl: 'Soort lidgeld', fr: 'Type de cotisation', en: 'Fee type' },
  msStandard: { tr: 'Standart', nl: 'Standaard', fr: 'Standard', en: 'Standard' },
  msWomen: { tr: 'Kadın', nl: 'Vrouwen', fr: 'Femmes', en: 'Women' },
  msYouth: { tr: 'Genç (18-25)', nl: 'Jongeren (18-25)', fr: 'Jeunes (18-25)', en: 'Youth (18-25)' },
  msBoard: { tr: 'Yönetim', nl: 'Bestuur', fr: 'Comité', en: 'Board' },
  msBusiness: { tr: 'Kurumsal', nl: 'Zakelijk', fr: 'Entreprise', en: 'Business' },
  msChild: { tr: 'Çocuk (muaf)', nl: 'Kind (vrijgesteld)', fr: 'Enfant (exempté)', en: 'Child (exempt)' },

  owData: { tr: 'Bilgilerin', nl: 'Je gegevens', fr: 'Vos données', en: 'Your details' },
  owBoard: { tr: 'Bunları yönetim değiştirir. Bir yanlış görürsen bize yaz.', nl: 'Dit wijzigt het bestuur. Klopt er iets niet, schrijf ons dan.', fr: 'Ces données sont modifiées par le comité. Une erreur ? Écrivez-nous.', en: 'The board changes these. Write to us if something is wrong.' },
  owName: { tr: 'Ad ve soyad', nl: 'Voor- en achternaam', fr: 'Prénom et nom', en: 'Name' },
  owContact: { tr: 'İletişim bilgilerin', nl: 'Je contactgegevens', fr: 'Vos coordonnées', en: 'Your contact details' },
  owLanguage: { tr: 'Mesajların dili', nl: 'Taal van onze berichten', fr: 'Langue de nos messages', en: 'Language of our messages' },
  owSave: { tr: 'Kaydet', nl: 'Opslaan', fr: 'Enregistrer', en: 'Save' },
  owSaved: { tr: 'Bilgilerin kaydedildi.', nl: 'Je gegevens zijn opgeslagen.', fr: 'Vos données sont enregistrées.', en: 'Your details are saved.' },
} satisfies Record<string, Record<Language, string>>;

export type MemberTextKey = keyof typeof MEMBER_TEXTS;
export const MEMBER_TEXT_KEYS = Object.keys(MEMBER_TEXTS) as MemberTextKey[];
export type MemberTexts = Record<MemberTextKey, string>;
