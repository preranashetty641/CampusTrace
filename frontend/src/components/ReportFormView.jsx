import { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Lock,
  ImagePlus,
  X,
} from "lucide-react";
import { api } from "../services/api";
import {
  CAMPUS_LOCATIONS,
  ITEM_CATEGORIES,
  getTodayISO,
} from "../utils/itemHelpers";

const initialForm = () => ({
  item_name: "",
  category: ITEM_CATEGORIES[0],
  customCategory: "",
  brand: "",
  colour: "",
  location: "",
  date: getTodayISO(),
  time: "",
  description: "",
  distinguishing_features: "",
  image: null,
});

export function ReportFormView({
  mode,
  user,
  onModeChange,
  onSuccess,
  onCancel,
  onRequireAuth,
}) {
  const isLost = mode === "lost";
  const dateField = isLost ? "lost_date" : "found_date";
  const timeField = isLost ? "lost_time" : "found_time";

  const [form, setForm] = useState(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [createdRecord, setCreatedRecord] = useState(null);
  const [imagePreview, setImagePreview] = useState("");

  function updateField(name, value) {
    setForm((prev) => ({ ...prev, [name]: value }));
    if (error) setError("");
  }

  function handleImageChange(e) {
    const file = e.target.files?.[0];

    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      setError("Please select a JPG, PNG, or WEBP image.");
      e.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must not exceed 5 MB.");
      e.target.value = "";
      return;
    }

    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
    }

    setForm((prev) => ({ ...prev, image: file }));
    setImagePreview(URL.createObjectURL(file));
    setError("");
  }

  function removeImage() {
    if (imagePreview) URL.revokeObjectURL(imagePreview);

    setImagePreview("");
    setForm((prev) => ({ ...prev, image: null }));

    const input = document.getElementById("item_image");
    if (input) input.value = "";
  }

  async function handleSubmit(e) {
    e.preventDefault();

    if (!user?.user_id) {
      onRequireAuth();
      return;
    }

    const resolvedCategory =
      form.category === "__custom__"
        ? form.customCategory.trim()
        : form.category.trim();

    if (!form.item_name.trim()) {
      setError("Please enter the item name.");
      return;
    }

    if (!resolvedCategory) {
      setError("Please select or enter a category.");
      return;
    }

    if (!form.location.trim()) {
      setError("Please enter the campus location.");
      return;
    }

    if (!form.date) {
      setError(
        `Please select the date the item was ${isLost ? "lost" : "found"}.`
      );
      return;
    }

    if (!form.description.trim()) {
      setError("Please provide a short public description.");
      return;
    }

    const payload = {
      user_id: user.user_id,
      item_name: form.item_name.trim(),
      category: resolvedCategory,
      brand: form.brand.trim() || null,
      colour: form.colour.trim() || null,
      description: form.description.trim(),
      location: form.location.trim(),
      [dateField]: form.date,
      [timeField]: form.time || null,
      ...(form.distinguishing_features.trim()
        ? {
            distinguishing_features:
              form.distinguishing_features.trim(),
          }
        : {}),
    };

    setSubmitting(true);
    setError("");

    try {
      const response = isLost
        ? await api.reportLostItem(payload)
        : await api.reportFoundItem(payload);

      const createdId = isLost
        ? response.lost_item_id
        : response.found_item_id;

      let successMessage = response.message;
      let imageUploadFailed = false;

      // Upload image after successfully creating the report.
      if (form.image) {
        try {
          await api.uploadItemImage({
            item_type: isLost ? "lost" : "found",
            item_id: createdId,
            image: form.image,
          });

          successMessage += " Image uploaded successfully.";
        } catch (imageError) {
          imageUploadFailed = true;

          successMessage +=
            ` Your report was saved, but image upload failed: ${imageError.message}`;
        }
      }

      setCreatedRecord({
        code: `${isLost ? "L" : "F"}-${String(createdId ?? 0).padStart(4, "0")}`,
        message: successMessage,
        imageUploadFailed,
      });

      await onSuccess?.();
    } catch (err) {
      setError(err.message || "Failed to submit report.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleResetForAnother() {
    if (imagePreview) URL.revokeObjectURL(imagePreview);

    setCreatedRecord(null);
    setError("");
    setImagePreview("");
    setForm(initialForm());
  }

  return (
    <section className="form-container">
      <div style={{ marginBottom: "10px" }}>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={onCancel}
          style={{ paddingLeft: "4px" }}
        >
          <ArrowLeft size={14} />
          Back to registry
        </button>
      </div>

      <div className="form-header-row">
        <div>
          <h1 className="page-title">
            {isLost ? "Report a Lost Item" : "Report a Found Item"}
          </h1>
        </div>

        <div className="segmented" role="group" aria-label="Report type">
          <button
            type="button"
            className={`segmented-btn ${isLost ? "active" : ""}`}
            onClick={() => onModeChange("report-lost")}
          >
            Lost Item
          </button>

          <button
            type="button"
            className={`segmented-btn ${!isLost ? "active" : ""}`}
            onClick={() => onModeChange("report-found")}
          >
            Found Item
          </button>
        </div>
      </div>

      {!user && (
        <div className="banner banner-warning">
          <div className="banner-content">
            <Lock size={15} className="banner-icon" />
            <div>
              <span className="banner-title">Sign in required</span>
              <p className="banner-text">
                Please sign in with your campus account before submitting a
                report.
              </p>
            </div>
          </div>

          <div className="banner-actions">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onRequireAuth}
            >
              Sign in
            </button>
          </div>
        </div>
      )}

      {createdRecord && (
        <div
          className={`banner ${
            createdRecord.imageUploadFailed
              ? "banner-warning"
              : "banner-success"
          }`}
        >
          <div className="banner-content">
            {createdRecord.imageUploadFailed ? (
              <AlertCircle size={16} className="banner-icon" />
            ) : (
              <CheckCircle2 size={16} className="banner-icon" />
            )}

            <div>
              <span className="banner-title">
                {createdRecord.message} · Reference #{createdRecord.code}
              </span>

              <p className="banner-text">
                {createdRecord.imageUploadFailed
                  ? "Your report is saved and visible in the registry, but its image needs to be uploaded separately."
                  : "Your entry is now visible in the campus registry."}
              </p>
            </div>
          </div>

          <div className="banner-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleResetForAnother}
            >
              Submit another
            </button>

            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onCancel}
            >
              View registry
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="banner banner-error">
          <div className="banner-content">
            <AlertCircle size={16} className="banner-icon" />
            <div>
              <span className="banner-title">{error}</span>
            </div>
          </div>
        </div>
      )}

      <form className="form-card" onSubmit={handleSubmit} noValidate>
        <div className="form-section">
          <h2 className="form-section-title">Item Identification</h2>
          <p className="form-section-desc">
            Basic details shown publicly in the registry.
          </p>

          <div className="form-grid">
            <div className="field field-full">
              <label className="field-label" htmlFor="item_name">
                <span>
                  Item Name <span className="field-required">*</span>
                </span>
              </label>

              <input
                id="item_name"
                type="text"
                className="input"
                placeholder={
                  isLost
                    ? "e.g. Silver MacBook Air 13-inch"
                    : "e.g. Black Leather Bifold Wallet"
                }
                value={form.item_name}
                onChange={(e) => updateField("item_name", e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="category">
                <span>
                  Category <span className="field-required">*</span>
                </span>
              </label>

              <select
                id="category"
                className="select"
                value={form.category}
                onChange={(e) => updateField("category", e.target.value)}
              >
                {ITEM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value="__custom__">Other (specify)</option>
              </select>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="colour">
                <span>Colour</span>
                <span className="field-hint">Optional</span>
              </label>

              <input
                id="colour"
                type="text"
                className="input"
                placeholder="e.g. Silver, Navy Blue"
                value={form.colour}
                onChange={(e) => updateField("colour", e.target.value)}
              />
            </div>

            {form.category === "__custom__" && (
              <div className="field field-full">
                <label className="field-label" htmlFor="customCategory">
                  <span>
                    Custom Category <span className="field-required">*</span>
                  </span>
                </label>

                <input
                  id="customCategory"
                  type="text"
                  className="input"
                  placeholder="Enter category name"
                  value={form.customCategory}
                  onChange={(e) =>
                    updateField("customCategory", e.target.value)
                  }
                  required
                />
              </div>
            )}

            <div className="field field-full">
              <label className="field-label" htmlFor="brand">
                <span>Brand / Manufacturer</span>
                <span className="field-hint">Optional</span>
              </label>

              <input
                id="brand"
                type="text"
                className="input"
                placeholder="e.g. Apple, Sony, Bellroy"
                value={form.brand}
                onChange={(e) => updateField("brand", e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="form-section">
          <h2 className="form-section-title">Item Photograph</h2>
          <p className="form-section-desc">
            Add a clear photograph to help identify the item. Optional, maximum
            5 MB.
          </p>

          <div className="field field-full">
            <label className="field-label" htmlFor="item_image">
              <span>Upload Item Image</span>
              <span className="field-hint">JPG, PNG or WEBP</span>
            </label>

            <input
              id="item_image"
              type="file"
              className="input"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleImageChange}
              disabled={submitting || Boolean(createdRecord)}
            />

            {imagePreview && (
              <div
                style={{
                  marginTop: "12px",
                  position: "relative",
                  width: "fit-content",
                }}
              >
                <img
                  src={imagePreview}
                  alt="Selected item preview"
                  style={{
                    display: "block",
                    maxWidth: "240px",
                    maxHeight: "200px",
                    objectFit: "contain",
                    borderRadius: "10px",
                    border: "1px solid #ddd",
                  }}
                />

                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={removeImage}
                  disabled={submitting}
                  style={{ marginTop: "8px" }}
                >
                  <X size={14} />
                  Remove image
                </button>
              </div>
            )}

            {!imagePreview && (
              <p className="field-hint" style={{ marginTop: "8px" }}>
                <ImagePlus size={14} style={{ verticalAlign: "middle" }} /> No
                image selected.
              </p>
            )}
          </div>
        </div>

        <div className="form-section">
          <h2 className="form-section-title">When &amp; Where</h2>
          <p className="form-section-desc">
            Specify the building or area and approximate date.
          </p>

          <div className="form-grid">
            <div className="field field-full">
              <label className="field-label" htmlFor="location">
                <span>
                  Campus Location <span className="field-required">*</span>
                </span>
              </label>

              <input
                id="location"
                type="text"
                list="campus-locations-list"
                className="input"
                placeholder="e.g. Main Library, 2nd Floor"
                value={form.location}
                onChange={(e) => updateField("location", e.target.value)}
                required
              />

              <datalist id="campus-locations-list">
                {CAMPUS_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc} />
                ))}
              </datalist>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="event_date">
                <span>
                  {isLost ? "Date Lost" : "Date Found"}{" "}
                  <span className="field-required">*</span>
                </span>
              </label>

              <input
                id="event_date"
                type="date"
                className="input tabular"
                value={form.date}
                max={getTodayISO()}
                onChange={(e) => updateField("date", e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="event_time">
                <span>{isLost ? "Approximate Time" : "Time Found"}</span>
                <span className="field-hint">Optional</span>
              </label>

              <input
                id="event_time"
                type="time"
                className="input tabular"
                value={form.time}
                onChange={(e) => updateField("time", e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="form-section">
          <h2 className="form-section-title">
            Description &amp; Verification
          </h2>
          <p className="form-section-desc">
            Keep identifying secrets in the private verification note below.
          </p>

          <div className="form-grid">
            <div className="field field-full">
              <label className="field-label" htmlFor="description">
                <span>
                  Public Description <span className="field-required">*</span>
                </span>
              </label>

              <textarea
                id="description"
                rows={3}
                className="textarea"
                placeholder={
                  isLost
                    ? "Describe general appearance, sleeve or case, and where it was last seen."
                    : "Describe where it was found and general appearance without revealing private identifiers."
                }
                value={form.description}
                onChange={(e) => updateField("description", e.target.value)}
                required
              />
            </div>

            <div className="field field-full">
              <div className="private-box">
                <div className="private-box-header">
                  <Lock size={13} />
                  Private Verification Note
                  <span className="field-hint" style={{ marginLeft: "auto" }}>
                    Hidden from public view
                  </span>
                </div>

                <p className="private-box-note">
                  Only used to verify ownership during claim handoff. Add serial
                  numbers, lockscreen details, engraved initials, or specific
                  contents.
                </p>

                <textarea
                  id="distinguishing_features"
                  rows={2}
                  className="textarea"
                  placeholder="Optional: e.g. Serial ending in X9K2, blue sticker inside lid"
                  value={form.distinguishing_features}
                  onChange={(e) =>
                    updateField("distinguishing_features", e.target.value)
                  }
                />
              </div>
            </div>
          </div>
        </div>

        <div className="form-actions-bar">
          <span className="field-hint">
            {user ? `Submitting as ${user.full_name}` : "Sign in to submit"}
          </span>

          <div style={{ display: "flex", gap: "8px" }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onCancel}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting || !user || Boolean(createdRecord)}
            >
              {submitting
                ? "Submitting..."
                : isLost
                  ? "Submit Lost Report"
                  : "Submit Found Report"}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}