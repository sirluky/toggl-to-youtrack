# Toggl to YouTrack Time Entry Sync

This application synchronizes time entries from Toggl Track directly to YouTrack work items. It fetches time entries from Toggl, checks for existing work items in YouTrack, and either creates new work items or updates existing ones if the time/description doesn't match.

## Features

- ✅ Direct YouTrack API integration (no more Google Sheets)
- ✅ Automatic work item creation and updates
- ✅ Smart matching of existing work items by date and duration
- ✅ Batch processing by ticket for efficiency
- ✅ CSV backup of all processed entries
- ✅ Comprehensive error handling and logging

## Setup

1. **Clone and install dependencies:**
```bash
git clone <repository-url>
cd toggl-backup
npm install
```

2. **Create environment file:**
```bash
cp .env.template .env
```

3. **Configure your environment variables in `.env`:**
```env
# Get your Toggl API token from: https://track.toggl.com/profile
TOGGL_TRACK_API_TOKEN=your_toggl_api_token_here

# YouTrack configuration
YOUTRACK_URL=https://youtrack.comgate.cz/youtrack
YOUTRACK_TOKEN=your_youtrack_bearer_token_here
```

## Usage

### Available Scripts

- **Today's entries:** `npm run today`
- **This month's entries:** `npm run this-month` 
- **Previous month's entries:** `npm run previous-month`

### Time Entry Format

Your Toggl time entries should follow this format:
```
TICKET-123 Task Name - Actual work description
```

Where:
- `TICKET-123` is the YouTrack issue ID
- `Task Name` is ignored (everything before the first dash)
- `Actual work description` is what gets logged to YouTrack

## How it Works

1. **Fetch:** Gets time entries from Toggl for the specified date range
2. **Parse:** Extracts ticket ID and description from each entry
3. **Check:** Verifies the YouTrack issue exists
4. **Compare:** Looks for existing work items with matching date/duration
5. **Sync:** Either updates existing work items or creates new ones
6. **Backup:** Saves a CSV file with all processed entries

## Error Handling

- Invalid tickets (not found in YouTrack) are skipped with warnings
- Incomplete time entries (no stop time) are ignored
- Network errors are logged but don't stop processing other entries
- Detailed success/failure summary is provided after each run

## Development

The application is built with TypeScript and uses:
- `toggl-track` - Official Toggl Track API client
- `axios` - HTTP client for YouTrack API calls  
- `date-fns` - Date manipulation utilities

### Project Structure

- `src/exportModule.ts` - Main sync logic and YouTrack integration
- `src/youtrackClient.ts` - YouTrack API client wrapper
- `src/exportToday.ts` - Script for today's entries
- `src/exportThisMonth.ts` - Script for current month
- `src/exportPreviousMonth.ts` - Script for previous month