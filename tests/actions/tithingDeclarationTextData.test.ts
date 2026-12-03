import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildDeclarationIndex,
  fetchDeclarationRecords,
  getDeclarationYear,
  isDeclaredStatus,
  trimDeclarationDetails,
} from '@/actions/tithingDeclarationText/declarationDataHelper';
import { getDefaultTithingTextSettings } from '@/actions/tithingDeclarationText/settingsStorage';
import { Constants, Types } from '@/actions/tithingDeclarationText/types';
import {
  findUnitPairs,
  resolveUnitContext,
} from '@/actions/tithingDeclarationText/unitResolverHelper';
import { jsonResponse } from '../helpers/responseFixtures';
import { makeRecord } from '../helpers/tithingFixtures';

const ORIGIN = window.location.origin;
const UNIT: Types.UnitContext = { orgId: 99999, unitNumber: '12345', source: 'pageApi' };

/** Builds a resolver environment with stubbed resource entries and endpoint JSON. */
function makeEnv(
  entries: string[],
  responses: Record<string, unknown> = {}
): Types.UnitResolverEnvironment {
  return {
    doc: document,
    performance: { getEntriesByType: () => entries.map((name) => ({ name })) },
    fetchImpl: vi.fn(async (input: RequestInfo | URL) => {
      const body = responses[String(input)];
      return body === undefined ? jsonResponse({}, 404) : jsonResponse(body);
    }) as unknown as typeof fetch,
  };
}

/** Wraps details in the GraphQL response shape. */
function graphqlBody(details: unknown[]): unknown {
  return { data: { tithingDeclarationStatus: { details } } };
}

afterEach(() => {
  document.body.innerHTML = '';
  document.head.innerHTML = '';
});

describe('unit resolver', () => {
  it('skips zero placeholders in Next.js page data', async () => {
    document.body.innerHTML = `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
      props: { initialReduxState: { security: { unit: { orgId: 0, unitNumber: 0 } } } },
    })}</script>`;
    const result = await resolveUnitContext(getDefaultTithingTextSettings(), makeEnv([]));
    expect(result).toBeNull();
  });

  it('uses non-zero Next.js page data when present', async () => {
    document.body.innerHTML = `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
      props: { unit: { orgId: 99999, unitNumber: 12345 } },
    })}</script>`;
    const result = await resolveUnitContext(getDefaultTithingTextSettings(), makeEnv([]));
    expect(result).toEqual({ orgId: 99999, unitNumber: '12345', source: 'nextData' });
  });

  it('re-reads the page endpoints and accepts one agreed org/unit pair', async () => {
    const url = `${ORIGIN}/api/initializationData`;
    const env = makeEnv([url, `${ORIGIN}/static/app.js`, 'https://example.com/api/me'], {
      [url]: { user: { units: [{ orgId: '99999', unitNumber: 12345, name: 'Test Ward' }] } },
    });
    const result = await resolveUnitContext(getDefaultTithingTextSettings(), env);
    expect(result).toEqual({ orgId: 99999, unitNumber: '12345', source: 'pageApi' });
    expect(env.fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('treats several units as ambiguous and falls back to the settings unit', async () => {
    const url = `${ORIGIN}/api/accessible-units`;
    const env = makeEnv([url, `${ORIGIN}/api/menu/99999?lang=eng`], {
      [url]: [
        { orgId: 99999, unitNumber: 12345 },
        { orgId: 88888, unitNumber: 54321 },
      ],
    });
    const settings = { ...getDefaultTithingTextSettings(), unitNumber: '12345' };
    const result = await resolveUnitContext(settings, env);
    expect(result).toEqual({ orgId: 99999, unitNumber: '12345', source: 'settings' });
  });

  it('returns null without any unit source', async () => {
    expect(await resolveUnitContext(getDefaultTithingTextSettings(), makeEnv([]))).toBeNull();
  });

  it('finds distinct positive pairs anywhere in nested JSON', () => {
    const pairs = findUnitPairs({
      a: { orgId: 99999, unitNumber: 12345 },
      b: [
        { orgId: 99999, unitNumber: '12345' },
        { orgId: 0, unitNumber: 0 },
      ],
    });
    expect(pairs).toEqual([{ orgId: 99999, unitNumber: 12345 }]);
  });
});

describe('declaration records', () => {
  it('tries the trimmed query first and returns trimmed records', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(graphqlBody([{ ...makeRecord(), unitNumber: 12345 }]))
    );
    const records = await fetchDeclarationRecords(UNIT, 2026, fetchImpl as unknown as typeof fetch);
    expect(records).toEqual([makeRecord()]);
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(String(init.body));
    expect(body.query).toBe(Constants.TITHING_TRIMMED_QUERY);
    expect(body.variables).toEqual({ orgId: 99999, unitNumber: 12345, year: 2026 });
  });

  it('falls back to the exact query and discards donation fields', async () => {
    const withAmounts = {
      ...makeRecord(),
      declaredBy: 'MEMBER',
      age: 30,
      donationDetails: { tithingAmount: 100, totalAmount: 150 },
    };
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ errors: [{ message: 'rejected' }] }, 400))
      .mockResolvedValueOnce(jsonResponse(graphqlBody([withAmounts])));
    const records = await fetchDeclarationRecords(UNIT, 2026, fetchImpl as unknown as typeof fetch);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(records).toEqual([makeRecord()]);
    expect(JSON.stringify(records)).not.toMatch(/donation|Amount|declaredBy|age/);
  });

  it('returns null when both queries fail or the org ID is unknown', async () => {
    const failing = vi.fn(async () => jsonResponse({}, 403));
    expect(
      await fetchDeclarationRecords(UNIT, 2026, failing as unknown as typeof fetch)
    ).toBeNull();
    const noOrg = { ...UNIT, orgId: null };
    expect(
      await fetchDeclarationRecords(noOrg, 2026, failing as unknown as typeof fetch)
    ).toBeNull();
    expect(failing).toHaveBeenCalledTimes(2);
  });

  it('drops entries without a member UUID', () => {
    expect(trimDeclarationDetails([{ name: 'Doe, Jane' }, null, 'x'])).toEqual([]);
  });

  it('indexes by participant ID, UUID, and both name forms', () => {
    const index = buildDeclarationIndex([makeRecord()]);
    expect(index.byParticipantId.get('1000001')?.uuId).toBe('member-uuid-1');
    expect(index.byUuid.has('member-uuid-1')).toBe(true);
    expect(index.byName.get('smithjohnmichael')).toHaveLength(1);
    expect(index.byName.get('johnmichaelsmith')).toHaveLength(1);
  });

  it('recognizes declared statuses only', () => {
    ['FULL', 'part', 'PARTIAL', 'NON', 'non_tithe_payer', 'EXEMPT'].forEach((status) =>
      expect(isDeclaredStatus(status)).toBe(true)
    );
    [null, '', 'NOT_DECLARED', 'UNKNOWN'].forEach((status) =>
      expect(isDeclaredStatus(status)).toBe(false)
    );
  });

  it('reads the declaration year from the URL', () => {
    expect(getDeclarationYear(`${ORIGIN}/tithing-declaration?declarationYear=2025`)).toBe(2025);
    expect(getDeclarationYear(`${ORIGIN}/tithing-declaration`)).toBe(new Date().getFullYear());
    expect(getDeclarationYear('not a url')).toBe(new Date().getFullYear());
  });
});
