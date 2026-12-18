import { useEffect, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import interactionPlugin from "@fullcalendar/react/interaction";
import monarchThemePlugin from "@fullcalendar/react/themes/monarch";
import { Check, Pencil, X } from "lucide-react";
import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/monarch/theme.css";
import "@fullcalendar/react/themes/monarch/palettes/purple.css";
import { postsAPI } from "../services/api";
import { reportError } from "../services/reportError";

const nairobiDateParts = (date) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  return Object.fromEntries(parts.map(({ type, value }) => [type, value]));
};

const toNairobiInputs = (value) => {
  const date = new Date(value);
  const { year, month, day } = nairobiDateParts(date);
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
  return { date: `${year}-${month}-${day}`, time };
};

const formatNairobiDate = (value) =>
  new Intl.DateTimeFormat("en-KE", {
    timeZone: "Africa/Nairobi",
    dateStyle: "full",
    timeStyle: "short",
  }).format(new Date(value));

const calendarEventsFor = (posts) =>
  posts.map((post) => ({
    id: post.id,
    title: post.caption,
    start: post.scheduledAt,
    backgroundColor: post.status === "APPROVED" ? "#16a34a" : "#8b5cf6",
    borderColor: "transparent",
    extendedProps: { status: post.status, contentType: post.contentType, post },
  }));

function ContentCalendar() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedPost, setSelectedPost] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState({ caption: "", hashtags: "", date: "", time: "" });
  const [saving, setSaving] = useState(false);

  async function fetchPosts() {
    try {
      setError("");
      const response = await postsAPI.getAll();
      const posts = response.data.posts;
      setEvents(calendarEventsFor(posts));
      setSelectedPost((current) => current ? posts.find((post) => post.id === current.id) ?? null : null);
    } catch (err) {
      reportError(err, { action: "load-calendar" });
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
      await postsAPI.update(info.event.id, { scheduledAt: info.event.start.toISOString() });
      await fetchPosts();
    } catch (err) {
      reportError(err, { action: "reschedule-post", postId: info.event.id });
      console.error("Rescheduling failed:", err);
      info.revert();
      setError("Unable to reschedule this post.");
    }
  }

  function openPost(post) {
    setSelectedPost(post);
    setIsEditing(false);
    const scheduled = toNairobiInputs(post.scheduledAt);
    setForm({
      caption: post.caption,
      hashtags: (post.hashtags ?? []).join(" "),
      ...scheduled,
    });
  }

  function startEditing() {
    if (!selectedPost) return;
    openPost(selectedPost);
    setIsEditing(true);
  }

  async function savePost(event) {
    event.preventDefault();
    if (!selectedPost) return;
    setSaving(true);
    setError("");
    try {
      const scheduledAt = new Date(`${form.date}T${form.time}:00+03:00`);
      const response = await postsAPI.update(selectedPost.id, {
        caption: form.caption.trim(),
        hashtags: form.hashtags.split(/\s+/).filter(Boolean),
        scheduledAt: scheduledAt.toISOString(),
      });
      setSelectedPost(response.data.post);
      setIsEditing(false);
      await fetchPosts();
    } catch (err) {
      reportError(err, { action: "save-calendar-post", postId: selectedPost.id });
      console.error("Saving post failed:", err);
      setError(err.response?.data?.message ?? "Unable to save this post. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleApproval() {
    if (!selectedPost) return;
    setSaving(true);
    setError("");
    try {
      const status = selectedPost.status === "APPROVED" ? "DRAFT" : "APPROVED";
      const response = await postsAPI.update(selectedPost.id, { status });
      setSelectedPost(response.data.post);
      await fetchPosts();
    } catch (err) {
      reportError(err, { action: "toggle-post-approval", postId: selectedPost.id });
      console.error("Updating approval failed:", err);
      setError(err.response?.data?.message ?? "Unable to update approval. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="p-8 text-gray-400">Loading calendar...</p>;
  }

  return (
    <main className="min-h-screen bg-background px-3 py-6 text-white sm:px-6 sm:py-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8">
          <p className="mb-2 text-sm font-semibold text-purple-400">MSANII WANGU</p>
          <h1 className="text-2xl font-bold sm:text-3xl">Content calendar</h1>
          <p className="mt-2 text-gray-400">Organize and reschedule your upcoming content.</p>
        </header>

        <div className="mb-6 flex flex-wrap gap-5 text-sm">
          <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-purple-500" />Draft</span>
          <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-green-600" />Approved</span>
        </div>

        {error && <p className="mb-4 text-sm text-red-400" role="alert">{error}</p>}

        <section className="rounded-2xl border border-white/10 bg-surface p-2 sm:p-5" data-color-scheme="dark">
          <FullCalendar
            plugins={[dayGridPlugin, interactionPlugin, monarchThemePlugin]}
            themeSystem="monarch"
            initialView="dayGridMonth"
            headerToolbar={{ left: "prev,next today", center: "title", right: "" }}
            events={events}
            editable
            eventDrop={handleEventDrop}
            eventClick={(info) => openPost(info.event.extendedProps.post)}
            height="auto"
          />
        </section>
      </div>

      {selectedPost && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelectedPost(null);
        }}>
          <aside role="dialog" aria-modal="true" aria-labelledby="post-panel-title" className="h-full w-full max-w-xl overflow-y-auto border-l border-white/10 bg-[#191820] p-4 shadow-2xl sm:p-8">
            <div className="mb-8 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-purple-300">{selectedPost.contentType} · {selectedPost.status}</p>
                <h2 id="post-panel-title" className="mt-2 text-2xl font-semibold">Post details</h2>
              </div>
              <button type="button" onClick={() => setSelectedPost(null)} aria-label="Close post details" className="rounded-lg p-2 text-gray-400 hover:bg-white/10 hover:text-white"><X size={20} /></button>
            </div>

            {isEditing ? (
              <form onSubmit={savePost} className="space-y-5">
                <label className="block text-sm text-gray-300">Caption
                  <textarea required minLength={1} value={form.caption} onChange={(event) => setForm({ ...form, caption: event.target.value })} rows={7} className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 p-3 text-white outline-none focus:border-purple-400" />
                </label>
                <label className="block text-sm text-gray-300">Hashtags <span className="text-gray-500">(separate with spaces)</span>
                  <input value={form.hashtags} onChange={(event) => setForm({ ...form, hashtags: event.target.value })} className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 p-3 text-white outline-none focus:border-purple-400" />
                </label>
                <div className="grid grid-cols-2 gap-4">
                  <label className="text-sm text-gray-300">Date
                    <input required type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 p-3 text-white" />
                  </label>
                  <label className="text-sm text-gray-300">Time (EAT)
                    <input required type="time" value={form.time} onChange={(event) => setForm({ ...form, time: event.target.value })} className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 p-3 text-white" />
                  </label>
                </div>
                <div className="flex gap-3 pt-2">
                  <button disabled={saving} className="rounded-xl bg-purple-600 px-5 py-3 font-medium hover:bg-purple-500 disabled:opacity-50">{saving ? "Saving…" : "Save changes"}</button>
                  <button type="button" onClick={() => setIsEditing(false)} className="rounded-xl border border-white/10 px-5 py-3 text-gray-300 hover:bg-white/5">Cancel</button>
                </div>
              </form>
            ) : (
              <div className="space-y-6">
                <p className="text-sm text-gray-400">{formatNairobiDate(selectedPost.scheduledAt)} · East Africa Time</p>
                <section>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">Caption</h3>
                  <p className="whitespace-pre-wrap leading-7 text-gray-100">{selectedPost.caption}</p>
                </section>
                <section>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">Hashtags</h3>
                  <p className="text-purple-200">{(selectedPost.hashtags ?? []).join(" ") || "No hashtags"}</p>
                </section>
                {selectedPost.shootSuggestion && <section className="rounded-xl border border-purple-400/20 bg-purple-500/5 p-4">
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-purple-300">Photo / shoot suggestion</h3>
                  <p className="leading-6 text-gray-300">{selectedPost.shootSuggestion}</p>
                </section>}
                {selectedPost.photoUrl && <img src={selectedPost.photoUrl} alt="Post preview" className="max-h-72 w-full rounded-xl object-cover" />}
                <div className="flex flex-wrap gap-3 border-t border-white/10 pt-6">
                  <button type="button" onClick={startEditing} className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-gray-200 hover:bg-white/5"><Pencil size={16} /> Edit post</button>
                  <button type="button" disabled={saving} onClick={toggleApproval} className="flex items-center gap-2 rounded-xl bg-purple-600 px-4 py-3 font-medium hover:bg-purple-500 disabled:opacity-50"><Check size={17} />{selectedPost.status === "APPROVED" ? "Return to draft" : "Approve post"}</button>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </main>
  );
}

export default ContentCalendar;
