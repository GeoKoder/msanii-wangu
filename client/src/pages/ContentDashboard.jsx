import { useState, useEffect } from "react";
import { postsAPI } from "../services/api";
import { Sparkles, Loader2 } from "lucide-react";

function ContentDashboard() {
  const [loading, setLoading] = useState(false);
  const [posts, setPosts] = useState([]);
  const [error, setError] = useState("");

  async function fetchPosts() {
    try {
      setError("");

      const response = await postsAPI.getAll();
      setPosts(response.data.posts);
    } catch (err) {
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
    console.error("Content generation error:", err);

    setError(
      err.response?.data?.message ||
      "Unable to generate content. Please try again."
    );
  } finally {
    setLoading(false);
  }
}
  useEffect(() => {
    fetchPosts();
  }, []);

  return (
    <main className="min-h-screen bg-background px-6 py-10 text-white">
      <div className="mx-auto max-w-6xl">
        <header className="mb-10">
          <p className="mb-2 text-sm font-semibold text-purple-400">
            MSANII WANGU
          </p>

          <h1 className="text-3xl font-bold">Your content dashboard</h1>

          <p className="mt-2 text-gray-400">Your content, handled.</p>
        </header>

        <section className="rounded-2xl border border-white/10 bg-surface p-8">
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
              disabled={loading}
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

          {error && <p className="mt-6 text-sm text-red-400">{error}</p>}
        </section>

        <section className="mt-10">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-xl font-semibold">Generated posts</h2>

            <span className="text-sm text-gray-400">{posts.length} posts</span>
          </div>

          {posts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/20 p-12 text-center">
              <Sparkles className="mx-auto mb-4 text-purple-400" size={32} />

              <p className="text-gray-400">Your content calendar is waiting.</p>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {posts.map((post) => (
                <article
                  key={post.id}
                  className="rounded-xl border border-white/10 bg-surface p-5"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <span className="text-xs text-purple-400">
                      {post.contentType.replaceAll("_", " ")}
                    </span>

                    <span className="rounded-full bg-white/10 px-3 py-1 text-xs">
                      {post.status}
                    </span>
                  </div>

                  <p className="mb-4 text-sm leading-6 text-gray-200">
                    {post.caption}
                  </p>

                  <p className="mb-4 text-sm text-purple-300">
                    {post.hashtags.join(" ")}
                  </p>

                  <p className="text-xs text-gray-500">
                    {new Date(post.scheduledAt).toLocaleDateString()}
                  </p>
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
