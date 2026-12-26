import assert from "node:assert/strict";
import test from "node:test";
import { downloadPiMmPdf } from "./piMmPdfDownload.js";

const params = new URLSearchParams({ start_date: "01.03.2020", end_date: "31.03.2020", tipd: "1", komisija: "0" });
const user = (id, roles = ["PGI"]) => Response.json({ user_id: id, user_role: roles });
const pdf = (identity = "7") => new Response("%PDF-1.4", {
  headers: { "Content-Type": "application/pdf", "X-PGI-Report-Identity": identity },
});

function scenario(responses) {
  const requests = [];
  const options = {
    base: "http://test.invalid",
    params,
    expectedUser: 7,
    isLogoutStarted: () => false,
    read: async (url, options) => {
      requests.push({ url, options });
      return responses.shift();
    },
  };
  return { options, requests };
}

test("authenticated PDF uses the read transport and checks the same account before and after", async () => {
  const { options, requests } = scenario([user(7), pdf(), user(7)]);
  assert.equal(await (await downloadPiMmPdf(options)).text(), "%PDF-1.4");
  assert.equal(requests.length, 3);
  assert.match(requests[1].url, /\/reports\/pi-mm\/pdf\?/);
  assert.equal(requests[1].options.cache, "no-store");
  assert.equal(requests[1].options.headers.Accept, "application/pdf");
  assert.equal(requests[1].options.headers["X-PGI-Report-Identity"], "7");
});

test("identity mismatch before request prevents PDF access", async () => {
  const { options, requests } = scenario([user(8)]);
  await assert.rejects(downloadPiMmPdf(options), /session/);
  assert.equal(requests.length, 1);
});

test("identity change after response discards the PDF", async () => {
  const { options, requests } = scenario([user(7), pdf(), user(8)]);
  await assert.rejects(downloadPiMmPdf(options), /session/);
  assert.equal(requests.length, 3);
});

test("refusal and unexpected response type do not display a document", async () => {
  for (const response of [new Response(null, { status: 401 }), new Response("html")]) {
    const { options, requests } = scenario([user(7), response]);
    await assert.rejects(downloadPiMmPdf(options), /report/);
    assert.equal(requests.length, 2);
  }
});

test("logout stops PDF access before any request", async () => {
  const { options, requests } = scenario([]);
  options.isLogoutStarted = () => true;
  await assert.rejects(downloadPiMmPdf(options), /session/);
  assert.equal(requests.length, 0);
});

test("an ABA identity switch rejected by the server cannot display the PDF", async () => {
  const { options, requests } = scenario([user(7), new Response(null, { status: 409 })]);
  await assert.rejects(downloadPiMmPdf(options), /report/);
  assert.equal(requests.length, 2);
  assert.equal(requests[1].options.headers["X-PGI-Report-Identity"], "7");
});

test("unbound or mismatched PDF responses are rejected even with a valid media type", async () => {
  for (const response of [
    new Response("%PDF-1.4", { headers: { "Content-Type": "application/pdf" } }),
    pdf("8"),
  ]) {
    const { options, requests } = scenario([user(7), response]);
    await assert.rejects(downloadPiMmPdf(options), /session/);
    assert.equal(requests.length, 2);
  }
});

test("loss of PGI role after the response discards the document", async () => {
  const { options } = scenario([user(7), pdf(), user(7, ["DDN"])]);
  await assert.rejects(downloadPiMmPdf(options), /session/);
});
