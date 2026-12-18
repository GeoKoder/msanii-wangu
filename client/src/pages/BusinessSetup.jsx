import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { businessAPI } from "../services/api";
import { reportError } from "../services/reportError";


function BusinessSetup({ business, onSaved }) {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: "",
    location: "",
    services: "",
    audience: "",
    goals: "",
    brandVoiceSamples: "",
    tone: "Professional",
    description: "",
    website: "",
    instagramHandle: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!business) return;

    setFormData({
      name: business.name ?? "",
      location: business.location ?? "",
      services: business.services?.join(", ") ?? "",
      audience: business.audience ?? "",
      goals: business.goals?.join(", ") ?? "",
      brandVoiceSamples: business.brandVoiceSamples?.join("\n") ?? "",
      tone: business.tone ?? "Professional",
      description: business.description ?? "",
      website: business.website ?? "",
      instagramHandle: business.instagramHandle ?? "",
    });
  }, [business]);

  function handleChange(e) {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const toStringValue = (value) => {
        if (Array.isArray(value)) {
          return String(value[0] ?? "");
        }

        return String(value ?? "");
      };

      const toArray = (value, separator = ",") => {
        if (Array.isArray(value)) return value;

        return toStringValue(value)
          .split(separator)
          .map((item) => item.trim())
          .filter(Boolean);
      };

      const payload = {
        name: toStringValue(formData.name),
        location: toStringValue(formData.location),
        services: toArray(formData.services),
        audience: toStringValue(formData.audience),
        goals: toArray(formData.goals),
        brandVoiceSamples: toArray(formData.brandVoiceSamples, "\n"),
        tone: toStringValue(formData.tone),
        description: toStringValue(formData.description),
        website: toStringValue(formData.website),
        instagramHandle: toStringValue(formData.instagramHandle),
      };

      const response = await businessAPI.create(payload);
      onSaved(response.data.business);
      navigate("/dashboard");
    } catch (err) {
      reportError(err, { action: "save-business-profile" });
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          err.message ||
          "Failed to save business profile.",
      );
    } finally {
      setLoading(false);
    }
  }

  const inputStyle =
    "w-full rounded-lg border border-white/10 bg-[#25252d] px-4 py-3 text-white outline-none focus:border-purple-500";

  return (
    <main className="min-h-screen bg-background px-4 py-6 text-white sm:py-10">
      <div className="mx-auto max-w-2xl">
        <p className="mb-2 text-sm font-semibold text-purple-400">
          MSANII WANGU
        </p>

        <h1 className="mb-2 text-3xl font-bold">
          Let's get to know your business
        </h1>

        <p className="mb-8 text-gray-400">
          Tell us about your brand so we can create content that sounds like
          you.
        </p>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="mb-2 block">Business name *</label>
            <input
              name="name"
              value={formData.name}
              onChange={handleChange}
              className={inputStyle}
              placeholder="e.g Artfully Nelly"
              required
            />
          </div>

          <div>
            <label className="mb-2 block">Business location</label>
            <input
              name="location"
              value={formData.location}
              onChange={handleChange}
              className={inputStyle}
              placeholder="e.g Nairobi, Kenya"
            />
          </div>

          <div>
            <label className="mb-2 block">
              What products or services do you offer? *
            </label>
            <input
              name="services"
              value={formData.services}
              onChange={handleChange}
              className={inputStyle}
              placeholder="Fashion, styling, accessories"
              required
            />
          </div>

          <div>
            <label className="mb-2 block">Who is your target audience? *</label>
            <textarea
              name="audience"
              value={formData.audience}
              onChange={handleChange}
              className={inputStyle}
              rows="3"
              placeholder="Describe your ideal customers..."
              required
            />
          </div>

          <div>
            <label className="mb-2 block">
              What are your business goals? *
            </label>
            <input
              name="goals"
              value={formData.goals}
              onChange={handleChange}
              className={inputStyle}
              placeholder="Brand awareness, sales, engagement"
              required
            />
          </div>

          <div>
            <label className="mb-2 block">Brand voice</label>
            <select
              name="tone"
              value={formData.tone}
              onChange={handleChange}
              className={inputStyle}
            >
              <option>Professional</option>
              <option>Friendly</option>
              <option>Playful</option>
              <option>Luxury</option>
              <option>Bold</option>
              <option>Inspirational</option>
            </select>
          </div>

          <div>
            <label className="mb-2 block">
              Examples of your previous captions
            </label>
            <textarea
              name="brandVoiceSamples"
              value={formData.brandVoiceSamples}
              onChange={handleChange}
              className={inputStyle}
              rows="4"
              placeholder="Paste previous captions, one per line..."
            />
          </div>

          <div>
            <label className="mb-2 block">Business description</label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              className={inputStyle}
              rows="3"
              placeholder="Tell us more about your business..."
            />
          </div>

          <div>
            <label className="mb-2 block">Website</label>
            <input
              name="website"
              value={formData.website}
              onChange={handleChange}
              className={inputStyle}
              placeholder="https://example.com"
            />
          </div>

          <div>
            <label className="mb-2 block">Instagram handle</label>
            <input
              name="instagramHandle"
              value={formData.instagramHandle}
              onChange={handleChange}
              className={inputStyle}
              placeholder="@yourbusiness"
            />
          </div>

          {error && <p className="text-sm text-red-400">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-purple-600 py-3 font-semibold transition hover:bg-purple-700 disabled:opacity-50"
          >
            {loading
              ? "Saving..."
              : business
                ? "Update business profile"
                : "Save business profile"}
          </button>
        </form>
      </div>
    </main>
  );
}

export default BusinessSetup;
