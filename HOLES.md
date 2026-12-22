# HOLES

Where sallimmang got in the way while building multtae. Each one: what I wanted, what I did instead, what it cost.

1. **Can't scope a token to one type.** A read token reads every type. I wanted a token that could only read `event`.
   Instead the server asks for the event type only (`src/sallimmang.ts`), and a test fails on any other. Cost: the
   promise is "the server asks for events", not "the server can't read phone numbers". The README says so.
   **Closed by [sallimmang#95](https://github.com/geumul/sallimmang/issues/95):** a token now opens only the types ticked
   when it's made, and the README says to tick **Event**.

2. **Can't ask for "has a place".** I wanted only events with a place. Instead the page fetches every event in the
   day range and leaves out nothing for a missing place: it shows "Place not given". Cost: an event with no place is
   still fetched and sent through the page.

3. **Place filter can't be asked of sallimmang.** The place list is built from the events on the page, so it needs all
   of them. I filter by place here, not with `data.place=`. Cost: one request per page view that fetches the whole day
   range, however narrow the place is. Timed by Marisol at 3,000 events with a place picked: 47 ms.

4. **Sorting and paging skip entries.** The README says not to sort when you want every entry, because an entry whose
   day changes while you page can move past you. So I don't ask sallimmang to sort: every page is read in its own
   order and sorted here, soonest first. Cost: all the events in the day range are fetched on every page view, and
   sorted here. For 3,000 events Marisol measured 15 requests either way (15 ms fetched and sorted here, 35 ms sorted by sallimmang); a test checks that an event moved to an earlier day mid-walk is listed.
   The page stops after 100 pages (20,000 events), and then says so.

5. **Empty and removed look different.** An empty place is `null`. A field taken off the type is not there at all. I
   check for both. Cost: one more case in every reader.

6. **Sallimmang doesn't know what day it is.** "Upcoming" needs today, and the server's clock decides it unless
   `MULTTAE_TIMEZONE` is set. Cost: a deployment in one time zone with the server in another is wrong for a few hours
   a day, and nothing says so.

