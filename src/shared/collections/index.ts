import type { CollectionConfig, GlobalConfig } from 'payload';
import { may, nobody } from '@/shared/access';
import { ApplicationForm, ApplicationReferences, Applications, ApplicationTexts, Tasks } from './applications';
import { BoardUsers } from './board-users';
import { ClubNews, ClubNewsSource } from './club-news';
import { Documents } from './documents';
import { EventRegistrations, Events } from './events';
import { FamilyLinks } from './family';
import { withLanguages } from './languages';
import { LogEntries, logged } from './log-entries';
import { ActivationLinks, MemberCodes, MemberSessions } from './member-access';
import { Matches, MatchSource, MatchSources } from './matches';
import { Members, MembershipPeriods } from './members';
import { Messages, SentMessages } from './messages';
import { News } from './news';
import { Pages } from './pages';
import { PaymentDetails } from './payment-details';
import { Fees, Payments } from './payments';
import { Photos } from './photos';
import { IdentityRecords, IdentityRules, PrivateFiles } from './private';
import { RenewalRules } from './renewal-rules';
import { siteGlobals } from './site';
import { Benefits, SponsorContributions, Sponsors } from './sponsors';
import { WaitingMembers } from './waiting';
import { RememberedBrowsers, SignInCodes } from './sign-in';

/** Everything the board works with. Board Users and the log write their own, more precise, log entries. */
export const collections: CollectionConfig[] = [logged(Members), logged(WaitingMembers), logged(MembershipPeriods), logged(FamilyLinks), logged(Fees), logged(Payments), logged(Applications), logged(ApplicationReferences), logged(Tasks), BoardUsers, LogEntries, logged(SentMessages), SignInCodes, RememberedBrowsers, ActivationLinks, MemberCodes, MemberSessions, PrivateFiles, logged(IdentityRecords), logged(News), logged(Events), logged(EventRegistrations), logged(ClubNews), logged(Matches), logged(MatchSources), logged(Pages), logged(Sponsors), logged(Benefits), logged(SponsorContributions), logged(Photos), logged(Documents)].map(withLanguages);

/** One field, so a new area needs no database change. Changed on the page Roller. */
const RoleLevels: GlobalConfig = {
  slug: 'role-levels',
  label: 'Roller',
  admin: { hidden: true },
  custom: { area: 'system' },
  access: { read: may('system', 'view'), update: nobody },
  fields: [{ name: 'levels', type: 'json' }],
};

export const globals: GlobalConfig[] = [...siteGlobals, ClubNewsSource, MatchSource, PaymentDetails, RenewalRules, ApplicationForm, ApplicationTexts, IdentityRules, Messages, RoleLevels].map(withLanguages);
