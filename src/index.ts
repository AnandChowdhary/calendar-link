import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";

import {
  CalendarEvent,
  CalendarEventOrganizer,
  NormalizedCalendarEvent,
  Aol,
  Google,
  MsTeams,
  Outlook,
  Yahoo,
} from "./interfaces";
import { TimeFormats } from "./utils";

dayjs.extend(utc);

function stringify(input: Record<string, any>): string {
  const params = new URLSearchParams();
  Object.keys(input)
    .sort()
    .forEach((key) => {
      const value = input[key];
      if (value != null) {
        params.append(key, value);
      }
    });
  return params.toString().replace(/\+/g, "%20");
}

function formatTimes(
  { startTime, endTime }: NormalizedCalendarEvent,
  dateTimeFormat: keyof typeof TimeFormats
): { start: string; end: string } {
  const format = TimeFormats[dateTimeFormat];
  return { start: startTime.format(format), end: endTime.format(format) };
}

const parseDate = (date: CalendarEvent["start"], allDay?: boolean, toUtc: boolean = true) => {
  if (allDay) {
    // Local-midnight Dates represent calendar days; other Dates retain their UTC day.
    if (date instanceof Date && date.getHours() === 0 && date.getMinutes() === 0 &&
        date.getSeconds() === 0 && date.getMilliseconds() === 0) {
      return dayjs.utc(dayjs(date).format("YYYY-MM-DD"));
    }
    return dayjs.utc(date);
  }
  return toUtc ? dayjs(date).utc() : dayjs(date);
};

export const eventify = (event: CalendarEvent, toUtc: boolean = true): NormalizedCalendarEvent => {
  const { start, end, duration, ...rest } = event;
  const startTime = parseDate(start, event.allDay, toUtc);
  const endTime = end
    ? parseDate(end, event.allDay, toUtc)
    : (() => {
        if (event.allDay) {
          return startTime.add(1, "day");
        }
        if (duration && duration.length == 2) {
          const value = Number(duration[0]);
          const unit = duration[1];
          return startTime.add(value, unit);
        }
        return startTime;
      })();
  return {
    ...rest,
    startTime: startTime,
    endTime: endTime,
  };
};

export const google = (calendarEvent: CalendarEvent): string => {
  const event = eventify(calendarEvent);
  const { start, end } = formatTimes(event, event.allDay ? "allDay" : "dateTimeUTC");
  const details: Google = {
    action: "TEMPLATE",
    text: event.title,
    details: event.description,
    location: event.location,
    trp: event.busy,
    dates: start + "/" + end,
    recur: event.rRule ? "RRULE:" + event.rRule : undefined,
  };
  if (event.guests && event.guests.length) {
    details.add = event.guests.join();
  }
  return `https://calendar.google.com/calendar/render?${stringify(details)}`;
};

export const outlook = (calendarEvent: CalendarEvent): string => {
  const event = eventify(calendarEvent, false);
  const { start, end } = formatTimes(event, "dateTimeLocal");
  const details: Outlook = {
    path: "/calendar/action/compose",
    rru: "addevent",
    startdt: start,
    enddt: end,
    subject: event.title,
    body: event.description,
    location: event.location,
    allday: event.allDay || false,
  };
  if (event.guests && event.guests.length) {
    details.to = event.guests.join();
  }
  return `https://outlook.live.com/calendar/0/action/compose?${stringify(details)}`;
};

export const outlookMobile = (calendarEvent: CalendarEvent): string => {
  const event = eventify(calendarEvent, false);
  const { start, end } = formatTimes(event, "dateTimeLocal");
  const details: Outlook = {
    path: "/calendar/action/compose",
    rru: "addevent",
    startdt: start,
    enddt: end,
    subject: event.title,
    body: event.description,
    location: event.location,
    allday: event.allDay || false,
  };
  if (event.guests && event.guests.length) {
    details.to = event.guests.join();
  }
  return `https://outlook.live.com/calendar/0/deeplink/compose?${stringify(details)}`;
};

export const office365 = (calendarEvent: CalendarEvent): string => {
  const event = eventify(calendarEvent, false);
  const { start, end } = formatTimes(event, "dateTimeLocal");
  const details: Outlook = {
    path: "/calendar/action/compose",
    rru: "addevent",
    startdt: start,
    enddt: end,
    subject: event.title,
    body: event.description,
    location: event.location,
    allday: event.allDay || false,
  };
  if (event.guests && event.guests.length) {
    details.to = event.guests.join();
  }
  return `https://outlook.office.com/calendar/0/action/compose?${stringify(details)}`;
};

export const office365Mobile = (calendarEvent: CalendarEvent): string => {
  const event = eventify(calendarEvent, false);
  const { start, end } = formatTimes(event, "dateTimeLocal");
  const details: Outlook = {
    path: "/calendar/action/compose",
    rru: "addevent",
    startdt: start,
    enddt: end,
    subject: event.title,
    body: event.description,
    location: event.location,
    allday: event.allDay || false,
  };
  if (event.guests && event.guests.length) {
    details.to = event.guests.join();
  }
  return `https://outlook.office.com/calendar/0/deeplink/compose?${stringify(details)}`;
};

export const yahoo = (calendarEvent: CalendarEvent): string => {
  const event = eventify(calendarEvent);
  const { start, end } = formatTimes(event, event.allDay ? "allDay" : "dateTimeUTC");
  const details: Yahoo = {
    v: 60,
    title: event.title,
    st: start,
    et: end,
    desc: event.description,
    in_loc: event.location,
    dur: event.allDay ? "allday" : false,
  };
  return `https://calendar.yahoo.com/?${stringify(details)}`;
};

export const aol = (calendarEvent: CalendarEvent): string => {
    const event = eventify(calendarEvent);
    const { start, end } = formatTimes(event, event.allDay ? "allDay" : "dateTimeUTC");
    const details: Aol = {
      v: 60,
      title: event.title,
      st: start,
      et: end,
      desc: event.description,
      in_loc: event.location,
      dur: event.allDay ? "allday" : false,
    };
    return `https://calendar.aol.com/?${stringify(details)}`;
};

// https://learn.microsoft.com/en-us/microsoftteams/platform/concepts/build-and-test/deep-link-workflow?tabs=teamsjs-v2#configure-deep-link-manually-to-open-a-meeting-scheduling-dialog
export const msTeams = (calendarEvent: CalendarEvent): string => {
  const event = eventify(calendarEvent);
  const details: MsTeams = {
    subject: event.title,
    content: event.description,
    startTime: event.startTime.toISOString(),
    endTime: event.endTime.toISOString(),
  };
  if (event.guests && event.guests.length) {
    details.attendees = event.guests.join();
  }
  return `https://teams.microsoft.com/l/meeting/new?${stringify(details)}`;
};

// RFC 5545 section 3.3.11: in TEXT values, backslash, semicolon and comma
// must be escaped, and line breaks are written as "\n".
const escapeIcsText = (value: string): string =>
  value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n/g, "\\n");

// Values that are not TEXT (URL, UID, RRULE, STATUS...) cannot hold escapes,
// but a line break in them would start a new property, so flatten it.
const singleLine = (value: string): string => value.replace(/[\r\n]+/g, " ");

export const ics = (calendarEvent: CalendarEvent): string => {
  const event = eventify(calendarEvent);
  const formattedTitle: string = escapeIcsText(event.title || "");
  const formattedDescription: string = escapeIcsText(event.description || "");
  const formattedLocation: string = escapeIcsText(event.location || "");

  const { start, end } = formatTimes(event, event.allDay ? "allDay" : "dateTimeUTC");
  const dateStamp = dayjs(new Date()).utc().format(TimeFormats["dateTimeUTC"]);
  const calendarChunks = [
    {
      key: "BEGIN",
      value: "VCALENDAR",
    },
    {
      key: "VERSION",
      value: "2.0",
    },
    {
      key: "PRODID",
      value: (event.productId || "-//AnandChowdhary//calendar-link//EN").replace(/[\r\n]+/g, " "),
    },
    {
      key: "BEGIN",
      value: "VEVENT",
    },
    {
      key: "URL",
      value: event.url,
    },
    {
      key: event.allDay ? "DTSTART;VALUE=DATE" : "DTSTART",
      value: start,
    },
    {
      key: event.allDay ? "DTEND;VALUE=DATE" : "DTEND",
      value: end,
    },
    {
      key: "DTSTAMP",
      value: dateStamp,
    },
    ...(event.allDay ? [
      {
        key: "X-MICROSOFT-CDO-ALLDAYEVENT",
        value: "TRUE"
      },
      {
        key: "X-MICROSOFT-MSNCALENDAR-ALLDAYEVENT",
        value: "TRUE"
      }] : []),
    {
      key: "RRULE",
      value: event.rRule,
    },
    {
      key: "SUMMARY",
      value: formattedTitle,
    },
    {
      key: "DESCRIPTION",
      value: formattedDescription,
    },
    {
      key: "LOCATION",
      value: formattedLocation,
    },
    {
      key: "ORGANIZER",
      value: event.organizer,
    },
    {
      key: "STATUS",
      value: event.status,
    },
    {
      key: "UID",
      value: event.uid || Math.floor(Math.random() * 100000).toString().replace(".", ""),
    },
    {
      key: "END",
      value: "VEVENT",
    },
    {
      key: "END",
      value: "VCALENDAR",
    },
  ];

  let calendarUrl: string = "";

  calendarChunks.forEach((chunk) => {
    if (chunk.value) {
      if (chunk.key == "ORGANIZER") {
        const value = chunk.value as CalendarEventOrganizer;
        // CN is a parameter value: it cannot contain DQUOTE, and must be quoted
        // when it contains ":", ";" or ",".
        const name = singleLine(value.name).replace(/"/g, "'");
        const cn = /[:;,]/.test(name) ? `"${name}"` : name;
        calendarUrl += `${chunk.key};${encodeURIComponent(
          `CN=${cn}:MAILTO:${singleLine(value.email)}\r\n`
        )}`;
      } else {
        calendarUrl += `${chunk.key}:${encodeURIComponent(`${singleLine(String(chunk.value))}\r\n`)}`;
      }
    }
  });

  return `data:text/calendar;charset=utf8,${calendarUrl}`;
};

export { CalendarEvent };
