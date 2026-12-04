export const sendFile = async (file: File) => {
  const form = new FormData();
  form.set("file", file);
  const response = await fetch("/api/uploads", { method: "POST", body: form });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { message?: string };
    return Promise.reject(new Error(body.message ?? "Upload failed"));
  }
};
