import * as migration_20261230_144929_members_and_board_users from './20261230_144929_members_and_board_users';
import * as migration_20261230_153525_board_sign_in from './20261230_153525_board_sign_in';
import * as migration_20261230_162903_roles_and_log from './20261230_162903_roles_and_log';
import * as migration_20261230_164833_site_settings from './20261230_164833_site_settings';
import * as migration_20261230_192800_messages from './20261230_192800_messages';
import * as migration_20261230_212812_remove_recovery_codes from './20261230_212812_remove_recovery_codes';
import * as migration_20261230_213058_remembered_browsers from './20261230_213058_remembered_browsers';
import * as migration_20261230_221504_member_register from './20261230_221504_member_register';
import * as migration_20261231_101852_fees_and_payments from './20261231_101852_fees_and_payments';
import * as migration_20261231_170712_payment_page from './20261231_170712_payment_page';
import * as migration_20261231_173410_member_sign_in from './20261231_173410_member_sign_in';
import * as migration_20261231_204445_private_storage from './20261231_204445_private_storage';
import * as migration_20261231_220345_applications from './20261231_220345_applications';
import * as migration_20261231_232725_gender from './20261231_232725_gender';
import * as migration_20261231_233126_form_countries from './20261231_233126_form_countries';
import * as migration_20270101_112349_address from './20270101_112349_address';
import * as migration_20270101_120146_references from './20270101_120146_references';
import * as migration_20270101_123618_decisions from './20270101_123618_decisions';
import * as migration_20270101_133401_member_cards from './20270101_133401_member_cards';
import * as migration_20270101_140227_renewal_rules from './20270101_140227_renewal_rules';
import * as migration_20270101_142533_news from './20270101_142533_news';
import * as migration_20270101_172004_pages_story_documents from './20270101_172004_pages_story_documents';
import * as migration_20270101_185850_waiting_members from './20270101_185850_waiting_members';
import * as migration_20270101_194531_activation from './20270101_194531_activation';
import * as migration_20270101_200408_sponsors from './20270101_200408_sponsors';
import * as migration_20270101_204537_club_news from './20270101_204537_club_news';
import * as migration_20270101_210729_matches from './20270101_210729_matches';
import * as migration_20270101_213009_euroleague from './20270101_213009_euroleague';
import * as migration_20270101_223442_european_table from './20270101_223442_european_table';
import * as migration_20270101_224931_contact from './20270101_224931_contact';
import * as migration_20270101_230909_events from './20270101_230909_events';
import * as migration_20270102_102637_family from './20270102_102637_family';

export const migrations = [
  {
    up: migration_20261230_144929_members_and_board_users.up,
    down: migration_20261230_144929_members_and_board_users.down,
    name: '20261230_144929_members_and_board_users',
  },
  {
    up: migration_20261230_153525_board_sign_in.up,
    down: migration_20261230_153525_board_sign_in.down,
    name: '20261230_153525_board_sign_in',
  },
  {
    up: migration_20261230_162903_roles_and_log.up,
    down: migration_20261230_162903_roles_and_log.down,
    name: '20261230_162903_roles_and_log',
  },
  {
    up: migration_20261230_164833_site_settings.up,
    down: migration_20261230_164833_site_settings.down,
    name: '20261230_164833_site_settings',
  },
  {
    up: migration_20261230_192800_messages.up,
    down: migration_20261230_192800_messages.down,
    name: '20261230_192800_messages',
  },
  {
    up: migration_20261230_212812_remove_recovery_codes.up,
    down: migration_20261230_212812_remove_recovery_codes.down,
    name: '20261230_212812_remove_recovery_codes',
  },
  {
    up: migration_20261230_213058_remembered_browsers.up,
    down: migration_20261230_213058_remembered_browsers.down,
    name: '20261230_213058_remembered_browsers',
  },
  {
    up: migration_20261230_221504_member_register.up,
    down: migration_20261230_221504_member_register.down,
    name: '20261230_221504_member_register',
  },
  {
    up: migration_20261231_101852_fees_and_payments.up,
    down: migration_20261231_101852_fees_and_payments.down,
    name: '20261231_101852_fees_and_payments',
  },
  {
    up: migration_20261231_170712_payment_page.up,
    down: migration_20261231_170712_payment_page.down,
    name: '20261231_170712_payment_page',
  },
  {
    up: migration_20261231_173410_member_sign_in.up,
    down: migration_20261231_173410_member_sign_in.down,
    name: '20261231_173410_member_sign_in',
  },
  {
    up: migration_20261231_204445_private_storage.up,
    down: migration_20261231_204445_private_storage.down,
    name: '20261231_204445_private_storage',
  },
  {
    up: migration_20261231_220345_applications.up,
    down: migration_20261231_220345_applications.down,
    name: '20261231_220345_applications',
  },
  {
    up: migration_20261231_232725_gender.up,
    down: migration_20261231_232725_gender.down,
    name: '20261231_232725_gender',
  },
  {
    up: migration_20261231_233126_form_countries.up,
    down: migration_20261231_233126_form_countries.down,
    name: '20261231_233126_form_countries',
  },
  {
    up: migration_20270101_112349_address.up,
    down: migration_20270101_112349_address.down,
    name: '20270101_112349_address',
  },
  {
    up: migration_20270101_120146_references.up,
    down: migration_20270101_120146_references.down,
    name: '20270101_120146_references',
  },
  {
    up: migration_20270101_123618_decisions.up,
    down: migration_20270101_123618_decisions.down,
    name: '20270101_123618_decisions',
  },
  {
    up: migration_20270101_133401_member_cards.up,
    down: migration_20270101_133401_member_cards.down,
    name: '20270101_133401_member_cards',
  },
  {
    up: migration_20270101_140227_renewal_rules.up,
    down: migration_20270101_140227_renewal_rules.down,
    name: '20270101_140227_renewal_rules',
  },
  {
    up: migration_20270101_142533_news.up,
    down: migration_20270101_142533_news.down,
    name: '20270101_142533_news',
  },
  {
    up: migration_20270101_172004_pages_story_documents.up,
    down: migration_20270101_172004_pages_story_documents.down,
    name: '20270101_172004_pages_story_documents',
  },
  {
    up: migration_20270101_185850_waiting_members.up,
    down: migration_20270101_185850_waiting_members.down,
    name: '20270101_185850_waiting_members',
  },
  {
    up: migration_20270101_194531_activation.up,
    down: migration_20270101_194531_activation.down,
    name: '20270101_194531_activation',
  },
  {
    up: migration_20270101_200408_sponsors.up,
    down: migration_20270101_200408_sponsors.down,
    name: '20270101_200408_sponsors',
  },
  {
    up: migration_20270101_204537_club_news.up,
    down: migration_20270101_204537_club_news.down,
    name: '20270101_204537_club_news',
  },
  {
    up: migration_20270101_210729_matches.up,
    down: migration_20270101_210729_matches.down,
    name: '20270101_210729_matches',
  },
  {
    up: migration_20270101_213009_euroleague.up,
    down: migration_20270101_213009_euroleague.down,
    name: '20270101_213009_euroleague',
  },
  {
    up: migration_20270101_223442_european_table.up,
    down: migration_20270101_223442_european_table.down,
    name: '20270101_223442_european_table',
  },
  {
    up: migration_20270101_224931_contact.up,
    down: migration_20270101_224931_contact.down,
    name: '20270101_224931_contact',
  },
  {
    up: migration_20270101_230909_events.up,
    down: migration_20270101_230909_events.down,
    name: '20270101_230909_events',
  },
  {
    up: migration_20270102_102637_family.up,
    down: migration_20270102_102637_family.down,
    name: '20270102_102637_family'
  },
];
