import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { postsAPI } from "../services/api";
import { reportError } from "../services/reportError";

import { Sparkles, Loader2 } from "lucide-react";

function ContentDashboard() {
  const [loading, setLoading] = useState(false);
  const [posts, setPosts] = useState([]);
  const [error, setError] = useState("");
  const [editingPostId, setEditingPostId] = useState(null);

  const [editForm, setEditForm] = useState({
    caption: "",
    hashtags: "",
  });

  const now = Date.now();
  const thirtyDaysFromNow = now + 30 * 24 * 60 * 60 * 1000;
  const upcomingPosts = posts.filter((post) => {
    const scheduledAt = new Date(post.scheduledAt).getTime();
    return scheduledAt >= now && scheduledAt < thirtyDaysFromNow;
  });

  function handleEdit(post) {
    setEditingPostId(post.id);

    setEditForm({
      caption: post.caption,
      hashtags: post.hashtags.join(" "),
    });
  }

  async function handleSaveEdit(postId) {
    try {
      await postsAPI.update(postId, {
        caption: editForm.caption,
        hashtags: editForm.hashtags.split(/\s+/).filter(Boolean),
      });

      setEditingPostId(null);
      await fetchPosts();
    } catch (err) {
      reportError(err, { action: "edit-post", postId });
      console.error("Post update failed:", err);
      setError("Unable to update post.");
    }
  }

  async function fetchPosts() {
    try {
      setError("");

      const response = await postsAPI.getAll();
      setPosts(response.data.posts);
    } catch (err) {
      reportError(err, { action: "load-posts" });
      console.error("Fetching posts failed:", err);
      setError("Unable to load your saved posts.");
    }
  }

  async function handleGenerate() {
    try {
      setLoading(true);
      setError("");

      await postsAPI.generate();

      await fetchPosts();
    } catch (err) {
      reportError(err, { action: "generate-content-plan" });
      console.error("Content generation error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to generate content. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleApprove(postId) {
    try {
      await postsAPI.update(postId, {
        status: "APPROVED",
      });

      await fetchPosts();
    } catch (err) {
      reportError(err, { action: "approve-post", postId });
      console.error("Post approval failed:", err);

      setError(err.response?.data?.message || "Unable to approve post.");
    }
  }

  useEffect(() => {
    fetchPosts();
  }, []);

  return (
    <main className="min-h-screen bg-background px-4 py-6 text-white sm:px-6 sm:py-10">
      <div className="mx-auto max-w-6xl">
        <header className="mb-10">
          <p className="mb-2 text-sm font-semibold text-purple-400">
            MSANII WANGU
          </p>

          <h1 className="text-2xl font-bold sm:text-3xl">Your content dashboard</h1>

          <p className="mt-2 text-gray-400">Your content, handled.</p>
        </header>

        <section className="rounded-2xl border border-white/10 bg-surface p-5 sm:p-8">
          <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-semibold">
                Your next 30 days of content
              </h2>

              <p className="mt-2 text-gray-400">
                Let AI create a content plan tailored to your business.
              </p>
            </div>

            <button
              onClick={handleGenerate}
              disabled={loading || upcomingPosts.length > 0}
              className="flex items-center gap-2 rounded-lg bg-primary px-6 py-3 font-semibold transition hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="animate-spin" size={18} />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles size={18} />
                  Generate content
                </>
              )}
            </button>
          </div>

          {upcomingPosts.length > 0 && (
            <p className="mt-6 text-sm text-gray-400">
              You already have {upcomingPosts.length} upcoming post{upcomingPosts.length === 1 ? "" : "s"}.
              Review or reschedule your plan in the{" "}
              <Link to="/calendar" className="font-medium text-purple-300 hover:text-purple-200">content calendar</Link>
              {" "}before generating another batch.
            </p>
          )}

          {error && <p className="mt-4 text-sm text-red-400" role="alert">{error}</p>}
        </section>

        <section className="mt-8 sm:mt-10">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-xl font-semibold">Upcoming posts</h2>

            <span className="text-sm text-gray-400">{upcomingPosts.length} posts</span>
          </div>

          {upcomingPosts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/20 p-12 text-center">
              <Sparkles className="mx-auto mb-4 text-purple-400" size={32} />

              <p className="text-gray-400">
                {posts.length === 0
                  ? "Your content calendar is waiting. Generate your first 30-day plan."
                  : "No posts are scheduled in the next 30 days."}
              </p>
              {posts.length > 0 && (
                <Link to="/calendar" className="mt-3 inline-block text-sm font-medium text-purple-300 hover:text-purple-200">
                  View older posts in the calendar
                </Link>
              )}
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {upcomingPosts.map((post) => (
                <article
                  key={post.id}
                  className="rounded-xl border border-white/10 bg-surface p-4 sm:p-5"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <span className="text-xs text-purple-400">
                      {post.contentType.replaceAll("_", " ")}
                    </span>

                    <span className="rounded-full bg-white/10 px-3 py-1 text-xs">
                      {post.status}
                    </span>
                  </div>

                  {editingPostId === post.id ? (
                    <div className="space-y-3">
                      <textarea
                        value={editForm.caption}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            caption: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border border-white/10 bg-[#25252d] p-3 text-sm text-white"
                        rows={5}
                      />

                      <input
                        value={editForm.hashtags}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            hashtags: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border border-white/10 bg-[#25252d] p-3 text-sm text-white"
                        placeholder="#fashion #style"
                      />

                      <div className="flex gap-2">
                        <button
                          onClick={() => handleSaveEdit(post.id)}
                          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold"
                        >
                          Save changes
                        </button>

                        <button
                          onClick={() => setEditingPostId(null)}
                          className="rounded-lg bg-white/10 px-4 py-2 text-sm"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="mb-4 text-sm leading-6 text-gray-200">
                        {post.caption}
                      </p>

                      <p className="mb-4 text-sm text-purple-300">
                        {post.hashtags.join(" ")}
                      </p>

                      <button
                        onClick={() => handleEdit(post)}
                        className="text-sm font-medium text-purple-400 hover:text-purple-300"
                      >
                        Edit post
                      </button>
                    </>
                  )}

                  <p className="text-xs text-gray-500">
                    {new Date(post.scheduledAt).toLocaleDateString()}
                  </p>

                  {post.status === "DRAFT" && (
                    <button
                      onClick={() => handleApprove(post.id)}
                      className="mt-4 w-full rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:bg-accent"
                    >
                      Approve post
                    </button>
                  )}

                  {post.status === "APPROVED" && (
                    <p className="mt-4 text-sm font-medium text-green-400">
                      ✓ Approved
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

export default ContentDashboard;
