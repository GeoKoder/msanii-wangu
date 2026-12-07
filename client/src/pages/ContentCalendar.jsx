import { useEffect, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import interactionPlugin from "@fullcalendar/react/interaction";
import monarchThemePlugin from "@fullcalendar/react/themes/monarch";
import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/monarch/theme.css";
import "@fullcalendar/react/themes/monarch/palettes/purple.css";
import { postsAPI } from "../services/api";

function ContentCalendar() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function fetchPosts() {
    try {
      setError("");

      const response = await postsAPI.getAll();

      const calendarEvents = response.data.posts.map((post) => ({
        id: post.id,
        title: post.caption,
        start: post.scheduledAt,
        backgroundColor: post.status === "APPROVED" ? "#16a34a" : "#8b5cf6",
        borderColor: "transparent",
        extendedProps: {
          status: post.status,
          contentType: post.contentType,
          post,
        },
      }));

      setEvents(calendarEvents);
    } catch (err) {
      console.error("Calendar loading failed:", err);
      setError("Unable to load your content calendar.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchPosts();
  }, []);

  async function handleEventDrop(info) {
    try {
      await postsAPI.update(info.event.id, {
        scheduledAt: info.event.start.toISOString(),
      });
    } catch (err) {
      console.error("Rescheduling failed:", err);
      info.revert();
      setError("Unable to reschedule this post.");
    }
  }

  const handleEventClick = (info) => {
    const post = info.event.extendedProps.post;

    alert(`Caption: ${post.caption}\n\nStatus: ${post.status}`);
  };

  if (loading) {
    return <p className="p-8 text-gray-400">Loading calendar...</p>;
  }

  return (
    <main className="min-h-screen bg-background px-6 py-10 text-white">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8">
          <p className="mb-2 text-sm font-semibold text-purple-400">
            MSANII WANGU
          </p>

          <h1 className="text-3xl font-bold">Content calendar</h1>

          <p className="mt-2 text-gray-400">
            Organize and reschedule your upcoming content.
          </p>
        </header>

        <div className="mb-6 flex flex-wrap gap-5 text-sm">
          <span className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-purple-500" />
            Draft
          </span>

          <span className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-green-600" />
            Approved
          </span>
        </div>

        {error && <p className="mb-4 text-sm text-red-400">{error}</p>}

        <section
          className="rounded-2xl border border-white/10 bg-surface p-5"
          data-color-scheme="dark"
        >
          <FullCalendar
            plugins={[dayGridPlugin, interactionPlugin, monarchThemePlugin]}
            themeSystem="monarch"
            initialView="dayGridMonth"
            headerToolbar={{
              left: "prev,next today",
              center: "title",
              right: "dayGridMonth",
            }}
            events={events}
            editable={true}
            eventDrop={handleEventDrop}
            eventClick={handleEventClick}
            height="auto"
          />
        </section>
      </div>
    </main>
  );
}

export default ContentCalendar;
