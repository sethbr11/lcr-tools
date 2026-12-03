import { describe, expect, it } from 'vitest';
import { buildDeclarationIndex } from '@/actions/tithingDeclarationText/declarationDataHelper';
import { buildContactIndex, decideRow } from '@/actions/tithingDeclarationText/rowMatchHelper';
import { Constants, Types } from '@/actions/tithingDeclarationText/types';
import { makeContact, makeRecord } from '../helpers/tithingFixtures';

const ROW: Types.RowInfo = {
  nameText: 'Smith, John Michael',
  participantId: '1000001',
  declared: false,
};

/** Builds match data from records and contacts. */
function data(
  records: Types.DeclarationRecord[] | null,
  contacts: Types.DirectoryContact[] | null,
  loading = false
): Types.MatchData {
  return {
    loading,
    declarations: records ? buildDeclarationIndex(records) : null,
    contacts: contacts ? buildContactIndex(contacts) : null,
  };
}

describe('row decisions', () => {
  it('shows nothing for declared rows and a loading marker while data loads', () => {
    expect(decideRow({ ...ROW, declared: true }, data(null, null, true))).toEqual({ kind: 'done' });
    expect(decideRow(ROW, data(null, null, true))).toEqual({ kind: 'loading' });
  });

  it('explains when Directory contacts are unavailable', () => {
    expect(decideRow(ROW, data([makeRecord()], null))).toEqual({
      kind: 'unavailable',
      reason: Constants.TITHING_REASON_DIRECTORY_UNAVAILABLE,
    });
  });

  it('matches by participant ID and member UUID (Tier A) with gender', () => {
    const contact = makeContact({ name: 'Different, Display' });
    const decision = decideRow(ROW, data([makeRecord()], [contact]));
    expect(decision).toEqual({
      kind: 'text',
      rowKey: 'member-uuid-1',
      recipient: {
        uuid: 'member-uuid-1',
        phoneDial: '+15555550101',
        phoneDisplay: '555-0101',
        firstName: 'John',
        lastName: 'Smith',
        gender: 'MALE',
      },
    });
  });

  it('matches Tier A by unique name when the row has no participant link', () => {
    const row = { ...ROW, participantId: null };
    const decision = decideRow(row, data([makeRecord({ participantId: null })], [makeContact()]));
    expect(decision.kind).toBe('text');
  });

  it('refuses rows where LCR data says declared but the radios do not', () => {
    const decision = decideRow(ROW, data([makeRecord({ status: 'FULL' })], [makeContact()]));
    expect(decision).toEqual({ kind: 'unavailable', reason: Constants.TITHING_REASON_DISAGREE });
  });

  it('reports members missing from the Directory', () => {
    const decision = decideRow(ROW, data([makeRecord()], [makeContact({ uuid: 'member-uuid-9' })]));
    expect(decision).toEqual({
      kind: 'unavailable',
      reason: Constants.TITHING_REASON_NOT_IN_DIRECTORY,
    });
  });

  it('falls back to Directory name matching (Tier B) without declaration data', () => {
    const exact = decideRow(ROW, data(null, [makeContact()]));
    expect(exact.kind === 'text' && exact.recipient.gender).toBeNull();

    const byFirstGiven = decideRow(
      { ...ROW, nameText: 'Smith, John' },
      data(null, [makeContact()])
    );
    expect(byFirstGiven.kind).toBe('text');
  });

  it('gives no button when a name matches more than one person', () => {
    const contacts = [
      makeContact({ uuid: 'member-uuid-1', head: false }),
      makeContact({ uuid: 'member-uuid-2', householdUuid: 'household-uuid-2', head: false }),
    ];
    expect(decideRow(ROW, data(null, contacts))).toEqual({
      kind: 'unavailable',
      reason: Constants.TITHING_REASON_NO_MATCH,
    });
  });

  it('prefers the single head of household among same-name matches', () => {
    const contacts = [
      makeContact({ uuid: 'member-uuid-1', head: true }),
      makeContact({ uuid: 'member-uuid-2', householdUuid: 'household-uuid-2', head: false }),
    ];
    const decision = decideRow(ROW, data(null, contacts));
    expect(decision.kind === 'text' && decision.rowKey).toBe('member-uuid-1');
  });

  it('texts another head of the household when the member has no phone', () => {
    const contacts = [
      makeContact({ phoneDial: null, phoneDisplay: null, head: true }),
      makeContact({
        uuid: 'member-uuid-2',
        name: 'Smith, Jane',
        givenName: 'Jane',
        phoneDial: '+15555550102',
        phoneDisplay: '555-0102',
      }),
    ];
    const records = [
      makeRecord(),
      makeRecord({
        uuId: 'member-uuid-2',
        participantId: null,
        gender: 'FEMALE',
        name: 'Jane Smith',
        nameSort: 'Smith, Jane',
      }),
    ];
    const decision = decideRow(ROW, data(records, contacts));
    expect(decision.kind).toBe('text');
    if (decision.kind !== 'text') return;
    expect(decision.rowKey).toBe('member-uuid-1');
    expect(decision.recipient).toMatchObject({
      uuid: 'member-uuid-2',
      firstName: 'Jane',
      gender: 'FEMALE',
      phoneDial: '+15555550102',
    });
  });

  it('shows "No number" when nobody in the household shares a phone', () => {
    const contacts = [
      makeContact({ phoneDial: null, phoneDisplay: null }),
      makeContact({ uuid: 'member-uuid-2', head: false, phoneDial: '+15555550102' }),
    ];
    expect(decideRow(ROW, data([makeRecord()], contacts))).toEqual({
      kind: 'unavailable',
      reason: Constants.TITHING_REASON_NO_PHONE,
    });
  });
});
