import {
  aol,
  google,
  ics,
  msTeams,
  office365,
  office365Mobile,
  outlook,
  outlookMobile,
  yahoo,
} from "./index";
import { CalendarEvent } from "./interfaces";

describe("ics PRODID", () => {
  const event: CalendarEvent = { title: "Launch", start: "2019-12-29", duration: [1, "hour"] };

  test("defaults to the calendar-link product ID", () => {
    expect(decodeURIComponent(ics(event))).toContain(
      "\r\nPRODID:-//AnandChowdhary//calendar-link//EN\r\n"
    );
  });

  test("uses a custom product ID when provided", () => {
    const link = decodeURIComponent(ics({ ...event, productId: "-//Your App//Calendar Export//EN" }));
    expect(link).toContain("\r\nPRODID:-//Your App//Calendar Export//EN\r\n");
    expect(link.match(/PRODID/g)).toHaveLength(1);
  });

  test("keeps a custom product ID on a single line", () => {
    const link = decodeURIComponent(ics({ ...event, productId: "-//App//X//EN\r\nX-INJECTED:1" }));
    expect(link).toContain("\r\nPRODID:-//App//X//EN X-INJECTED:1\r\n");
    expect(link).not.toContain("\r\nX-INJECTED");
  });
});

describe("ics text escaping", () => {
  const base: CalendarEvent = { title: "Launch", start: "2019-12-29", duration: [1, "hour"] };

  test("escapes commas, semicolons and backslashes in text fields (RFC 5545 3.3.11)", () => {
    const link = decodeURIComponent(ics({
      ...base,
      title: "Q&A; part 1, 2",
      description: "C:\\temp; a, b",
      location: "Main St 1, Berlin; Room 2",
    }));
    expect(link).toContain("\r\nSUMMARY:Q&A\\; part 1\\, 2\r\n");
    expect(link).toContain("\r\nDESCRIPTION:C:\\\\temp\\; a\\, b\r\n");
    expect(link).toContain("\r\nLOCATION:Main St 1\\, Berlin\\; Room 2\r\n");
  });

  test("keeps a multi-line title in one SUMMARY property", () => {
    const link = decodeURIComponent(ics({ ...base, title: "Launch\r\nX-INJECTED:1" }));
    expect(link).toContain("\r\nSUMMARY:Launch\\nX-INJECTED:1\r\n");
    expect(link).not.toContain("\r\nX-INJECTED");
  });

  test("keeps non-text values on a single line", () => {
    const link = decodeURIComponent(ics({
      ...base,
      url: "https://example.com\r\nX-INJECTED:1",
      uid: "abc\nX-INJECTED:2",
    }));
    expect(link).not.toContain("\r\nX-INJECTED");
  });

  test("quotes an organizer name that contains a separator", () => {
    const link = decodeURIComponent(ics({
      ...base,
      organizer: { name: "Doe, Jane", email: "jane@example.com" },
    }));
    expect(link).toContain('\r\nORGANIZER;CN="Doe, Jane":MAILTO:jane@example.com\r\n');
  });
});

describe("all-day events", () => {
  test("ics declares DATE values for both all-day boundaries", () => {
    const link = decodeURIComponent(
      ics({
        title: "Vacation",
        start: "2026-11-15",
        end: "2026-11-18",
        allDay: true,
      })
    );
    expect(link).toContain("\r\nDTSTART;VALUE=DATE:20261115\r\n");
    expect(link).toContain("\r\nDTEND;VALUE=DATE:20261118\r\n");
  });

  test("ics keeps timed boundaries as UTC DATE-TIME values", () => {
    const link = decodeURIComponent(
      ics({
        title: "Meeting",
        start: "2026-11-15T12:00:00Z",
        duration: [1, "hour"],
      })
    );
    expect(link).toContain("\r\nDTSTART:20261115T120000Z\r\n");
    expect(link).toContain("\r\nDTEND:20261115T130000Z\r\n");
    expect(link).not.toContain("VALUE=DATE");
  });

  test("ics date-only events are timezone-stable", () => {
    const link = ics({ title: "Dec 29", start: "2025-12-29", allDay: true });

    expect(decodeURIComponent(link)).toContain("DTSTART;VALUE=DATE:20251229");
    expect(decodeURIComponent(link)).toContain("DTEND;VALUE=DATE:20251230");
  });

  const berlinTest = Intl.DateTimeFormat().resolvedOptions().timeZone === "Europe/Berlin"
    ? test
    : test.skip;
  berlinTest("local Date midnights keep their calendar dates for all-day events", () => {
    const event: CalendarEvent = {
      title: "Vacation",
      start: new Date(2026, 8, 25),
      end: new Date(2026, 8, 27),
      allDay: true,
    };
    expect(event.start.toISOString()).toBe("2026-09-24T22:00:00.000Z");

    const link = decodeURIComponent(ics(event));
    expect(link).toContain("DTSTART;VALUE=DATE:20260925");
    expect(link).toContain("DTEND;VALUE=DATE:20260927");
    expect(new URL(google(event)).searchParams.get("dates")).toBe("20260925/20260927");
  });

  berlinTest("non-midnight Date instants retain their UTC day", () => {
    const link = decodeURIComponent(ics({
      title: "UTC instant",
      start: new Date("2026-09-25T23:30:00Z"),
      allDay: true,
    }));

    expect(link).toContain("DTSTART;VALUE=DATE:20260925");
    expect(link).toContain("DTEND;VALUE=DATE:20260926");
  });
});

for (const service of [
  aol,
  google,
  ics,
  msTeams,
  office365,
  office365Mobile,
  outlook,
  outlookMobile,
  yahoo,
]) {
  beforeAll(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2019-12-28T12:00:00.000Z"));

    jest.spyOn(Math, "random").mockReturnValue(0.12345);
  });

  afterAll(() => {
    jest.useRealTimers();
  });

  describe(`${service.name} service`, () => {
    test(`generate a ${service.name} link`, () => {
      const event: CalendarEvent = {
        title: "Birthday party",
        start: "2019-12-29",
        duration: [2, "hour"],
      };
      const link = service(event);
      expect(link).toMatchSnapshot();
    });

    test(`generate a ${service.name} link with description`, () => {
      const event: CalendarEvent = {
        title: "Birthday party",
        start: "2019-12-29",
        duration: [2, "hour"],
        description: "Bring gifts!",
      };
      const link = service(event);
      expect(link).toMatchSnapshot();
    });

    test(`generate a ${service.name} link with time & timezone`, () => {
      const event: CalendarEvent = {
        title: "Birthday party",
        start: "2019-12-29T12:00:00.000+01:00",
        duration: [2, "hour"],
      };
      const link = service(event);
      expect(link).toMatchSnapshot();
    });

    test(`generate an all day ${service.name} link`, () => {
      const event: CalendarEvent = {
        title: "Birthday party",
        start: "2019-12-29",
        allDay: true,
        status: "CONFIRMED",
      };
      const link = service(event);
      expect(link).toMatchSnapshot();
    });

    test(`generate a multi day ${service.name} link`, () => {
      const event: CalendarEvent = {
        title: "Birthday party",
        start: "2019-12-29",
        end: "2020-01-12",
        allDay: true,
      };
      const link = service(event);
      expect(link).toMatchSnapshot();
    });

    test(`generate a recurring ${service.name} link`, () => {
      const event: CalendarEvent = {
        title: "Birthday party",
        start: "2019-12-29",
        duration: [2, "hour"],
        rRule: "FREQ=YEARLY;INTERVAL=1",
      };
      const link = service(event);
      expect(link).toMatchSnapshot();
    });

    test(`generate a ${service.name} link with guests`, () => {
      const event: CalendarEvent = {
        title: "Birthday party",
        start: "2019-12-29",
        duration: [2, "hour"],
        guests: ["hello@example.com", "another@example.com"],
      };
      const link = service(event);
      expect(link).toMatchSnapshot();
    });

    if (service.name === ics.name) {
      test(`generate a ${service.name} link with uid`, () => {
        const event: CalendarEvent = {
          title: "Birthday party",
          start: "2019-12-29",
          duration: [2, "hour"],
          uid: 'abc_123'
        };
        const link = service(event);
        expect(link).toMatchSnapshot();
      });
    }
  });
}
