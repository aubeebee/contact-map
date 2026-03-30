
import { google } from "googleapis";
import fetch from "node-fetch";

const MAPBOX_TOKEN = process.env.MAPBOX_TOKEN;
const GOOGLE_SERVICE_ACCOUNT_EMAIL = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
const GOOGLE_PRIVATE_KEY = process.env.GOOGLE_PRIVATE_KEY.replace(/\n/g, "\n");
const SHEET_ID = process.env.SHEET_ID;

export default async function handler(req, res) {
  try {
    const auth = new google.auth.JWT(
      GOOGLE_SERVICE_ACCOUNT_EMAIL,
      null,
      GOOGLE_PRIVATE_KEY,
      ["https://www.googleapis.com/auth/spreadsheets.readonly"]
    );

    const sheets = google.sheets({ version: "v4", auth });
    const rows = await sheets.spreadsheets.values.get({
      spreadsheetId: SHEET_ID,
      range: "Sheet1"
    });

    const values = rows.data.values;
    const headers = values[0];

    const idx = {
      name: headers.indexOf("Name"),
      email: headers.indexOf("Email"),
      city: headers.indexOf("City"),
      state: headers.indexOf("State/Province"),
      country: headers.indexOf("Country")
    };

    const output = [];

    for (const row of values.slice(1)) {
      const name = row[idx.name];
      const email = row[idx.email];
      const city = row[idx.city];
      const state = row[idx.state];
      const country = row[idx.country];

      if (!city || !country) continue;

      const address = `${city}, ${state || ''}, ${country}`;

      const geoRes = await fetch(
        `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(address)}.json?access_token=${MAPBOX_TOKEN}`
      );

      const geo = await geoRes.json();
      const coords = geo.features?.[0]?.center;

      if (!coords) continue;

      output.push({ name, email, city, state, country, coords });
    }

    res.status(200).json(output);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load locations" });
  }
}
