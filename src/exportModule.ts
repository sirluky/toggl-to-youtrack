import { Toggl } from "toggl-track";
import { format, parseISO } from "date-fns";
import { google } from "googleapis";
import fs from "fs";
import { authenticate } from "@google-cloud/local-auth";
import { OAuth2Client } from "google-auth-library";
import open from "open";
import dotenv from "dotenv";

// Load environment variables from .env file
dotenv.config();

interface TimeEntry {
  id: number;
  start: string;
  stop: string | null;
  duration: number;
  description: string;
}

export interface DateRange {
  startDate: Date;
  endDate: Date;
}

export interface ExportOptions {
  dateRange: DateRange;
  outputFileName: string;
  periodName: string;
}

const toggl = new Toggl({
  auth: {
    token: process.env.TOGGL_TRACK_API_TOKEN as string,
  },
});

// Google Sheets configuration
const SCOPES = ["https://www.googleapis.com/auth/spreadsheets"];
const SPREADSHEET_ID = process.env.GOOGLE_SPREADSHEET_ID as string;
const SHEET_NAME = process.env.GOOGLE_SHEET_NAME || "List 1";
const TOKEN_PATH = "token.json";
const CREDENTIALS_PATH = "credentials.json";

const formatTimeEntry = (entry: TimeEntry, rowIndex: number): string[] => {
  const startDate = parseISO(entry.start);
  const formattedDate = format(startDate, "dd.M.yyyy");
  const startTime = format(startDate, "HH:mm");

  let endTime = "";
  let duration = "";

  if (entry.stop) {
    const stopDate = parseISO(entry.stop);
    endTime = format(stopDate, "HH:mm");
    // Use a formula to calculate the duration in Google Sheets on the correct row
    duration = `=C${rowIndex}-B${rowIndex}`;
  }

  const ticket = entry.description.split(" ")[0];
  const remainingDescription = entry.description.split(" ").slice(1).join(" ");

  let name = "";
  let description = remainingDescription;
  const separatorIndex = remainingDescription.indexOf("-");
  if (separatorIndex !== -1) {
    name = remainingDescription.slice(0, separatorIndex).trim();
    description = remainingDescription.slice(separatorIndex + 1).trim();
  }

  const curl = `=KDYŽ(JE.PRÁZDNÉ(A${rowIndex});"";"curl -d '{""usesMarkdown"": true, ""text"":"""&DOSADIT(G${rowIndex};"""";"")&""", ""date"":"&ZAOKROUHLIT((A${rowIndex}-DATUM(1970;1;1))*60*60*24)*1000&", ""duration"":{""minutes"":"&ZAOKROUHLIT(D${rowIndex}*24*60)&"}}' https://youtrack.comgate.cz/youtrack/api/issues/"&E${rowIndex}&"/timeTracking/workItems --insecure -H 'Authorization: Bearer "&cervenec!$G$1&"' -H 'Accept: application/json' -H 'Content-Type: application/json';")`;

  return [
    formattedDate,
    startTime,
    endTime,
    duration,
    ticket,
    name,
    description,
    curl,
  ];
};

const writeToGoogleSheets = async (data: string[][]) => {
  try {
    const auth = await getAuthClient();
    const sheets = google.sheets({ version: "v4", auth });

    // Clear everything except the first two rows
    await sheets.spreadsheets.values.clear({
      spreadsheetId: SPREADSHEET_ID,
      range: `${SHEET_NAME}!A3:Z`, // Assuming the data starts from row 3
    });

    // Write data starting from the third row
    await sheets.spreadsheets.values.update({
      spreadsheetId: SPREADSHEET_ID,
      range: `${SHEET_NAME}!A3`, // Start writing from row 3
      valueInputOption: "USER_ENTERED",
      requestBody: {
        values: data,
      },
    });

    console.log(
      "Data successfully written to Google Sheets, starting from the third row."
    );
  } catch (error) {
    console.error("Error writing to Google Sheets:", error);
  }
};

const getAuthClient = async () => {
  if (fs.existsSync(TOKEN_PATH)) {
    const token = JSON.parse(fs.readFileSync(TOKEN_PATH, "utf8"));
    const auth = new OAuth2Client();
    auth.setCredentials(token);

    // Check if the token is expired
    if (token.expiry_date && token.expiry_date < Date.now()) {
      console.log("Token expired, deleting token file.");
      fs.unlinkSync(TOKEN_PATH);
    } else {
      return auth;
    }
  }

  const auth = await authenticate({
    scopes: SCOPES,
    keyfilePath: __dirname + "/" + CREDENTIALS_PATH,
  });

  fs.writeFileSync(TOKEN_PATH, JSON.stringify(auth.credentials));
  console.log("Token stored to", TOKEN_PATH);

  return auth;
};

export const exportTimeEntries = async (options: ExportOptions) => {
  try {
    console.log(`Exporting time entries for ${options.periodName}...`);
    
    const entries = await toggl.timeEntry.list({
      startDate: options.dateRange.startDate.toISOString(),
      endDate: options.dateRange.endDate.toISOString(),
    });
    
    console.log(`Found ${entries.length} entries for ${options.periodName}`);
    
    // Sort entries by date (most recent first)
    const sortedEntries = entries.sort(
      (a, b) => new Date(b.start).getTime() - new Date(a.start).getTime()
    );

    // Group entries by date
    const groupedEntries: { [key: string]: TimeEntry[] } = {};
    sortedEntries.forEach((entry) => {
      const date = format(parseISO(entry.start), "yyyy-MM-dd");
      if (!groupedEntries[date]) {
        groupedEntries[date] = [];
      }
      groupedEntries[date].push(entry);
    });

    // Format entries
    const formattedEntries: string[][] = [
      [
        "datum",
        "od",
        "do",
        "čas",
        "ticket",
        "nazev",
        "popis",
        process.env.YOUTRACK_TOKEN,
      ],
    ];

    let rowIndex = 2; // Start from row 2 assuming the header is in row 1
    Object.entries(groupedEntries).forEach(([date, entries]) => {
      formattedEntries.push(["", "", "", "", "", "", ""]);
      rowIndex++; // Increase row index for the blank row
      entries.forEach((entry) => {
        formattedEntries.push(formatTimeEntry(entry, rowIndex + 2));
        rowIndex++; // Move to the next row for each entry
      });
    });

    // Create content that can be easily copied to Google Sheets
    const content = formattedEntries.map((row) => row.join(",")).join("\n");

    console.log(content);

    fs.writeFileSync(options.outputFileName, content);
    console.log(`CSV file saved as: ${options.outputFileName}`);

    await writeToGoogleSheets(formattedEntries);

    open(
      "https://docs.google.com/spreadsheets/d/1ZIxG9u7zADx7-xFbIc2UTL1zaEHTh6FUYn60_ciC1vA/edit?gid=0#gid=0"
    );
    
    console.log(`Export completed for ${options.periodName}!`);
  } catch (error) {
    console.error(`Error processing time entries for ${options.periodName}:`, error);
  }
};

// Helper functions for date ranges
export const getDateRanges = {
  today: (): DateRange => {
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    return { startDate: startOfDay, endDate: endOfDay };
  },
  
  thisMonth: (): DateRange => {
    const now = new Date();
    const startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    const endDate = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    return { startDate, endDate };
  },
  
  previousMonth: (): DateRange => {
    const now = new Date();
    const startDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endDate = new Date(now.getFullYear(), now.getMonth(), 1);
    return { startDate, endDate };
  }
};
