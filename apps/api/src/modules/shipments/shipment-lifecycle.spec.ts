import {
  getAllowedNextStatuses,
} from '@moveera/shared';

describe('Shipment lifecycle transitions', () => {
  it('resumes from the previous stage after DELAYED', () => {
    const allowed = getAllowedNextStatuses('DELAYED', [
      { status: 'RECEIVED_AT_CHINA_WAREHOUSE' },
      { status: 'DELAYED' },
    ]);

    expect(allowed).toContain('PROCESSING');
    expect(allowed).not.toContain('IN_TRANSIT');
    expect(allowed).not.toContain('OUT_FOR_DELIVERY');
  });

  it('resumes from the previous stage after HELD', () => {
    const allowed = getAllowedNextStatuses('HELD', [
      { status: 'RECEIVED_AT_CHINA_WAREHOUSE' },
      { status: 'PROCESSING' },
      { status: 'HELD' },
    ]);

    expect(allowed).toContain('IN_TRANSIT');
    expect(allowed).not.toContain('RECEIVED_AT_CHINA_WAREHOUSE');
    expect(allowed).not.toContain('OUT_FOR_DELIVERY');
  });

  it('preserves the original stage through repeated DELAYED and HELD statuses', () => {
    const allowed = getAllowedNextStatuses('HELD', [
      { status: 'IN_TRANSIT' },
      { status: 'DELAYED' },
      { status: 'HELD' },
    ]);

    expect(allowed).toContain('ARRIVED_IN_BANGLADESH');
    expect(allowed).not.toContain('PROCESSING');
    expect(allowed).not.toContain('OUT_FOR_DELIVERY');
  });

  it('allows cancellation while delayed when the previous stage permits it', () => {
    const allowed = getAllowedNextStatuses('DELAYED', [
      { status: 'PROCESSING' },
      { status: 'DELAYED' },
    ]);

    expect(allowed).toContain('CANCELLED');
  });

  it('allows only the next operational stage after OUT_FOR_DELIVERY', () => {
    const allowed = getAllowedNextStatuses('DELAYED', [
      { status: 'OUT_FOR_DELIVERY' },
      { status: 'DELAYED' },
    ]);

    expect(allowed).toContain('DELIVERED');
    expect(allowed).toContain('FAILED_DELIVERY');
    expect(allowed).not.toContain('PROCESSING');
  });

  it('rejects resuming when there is no previous operational status', () => {
    const allowed = getAllowedNextStatuses('DELAYED', [
      { status: 'DELAYED' },
    ]);

    expect(allowed).toEqual([]);
  });

  it('keeps normal transition rules unchanged', () => {
    const allowed = getAllowedNextStatuses('PROCESSING', [
      { status: 'PROCESSING' },
    ]);

    expect(allowed).toContain('IN_TRANSIT');
    expect(allowed).toContain('DELAYED');
    expect(allowed).toContain('HELD');
    expect(allowed).not.toContain('DELIVERED');
  });
});
