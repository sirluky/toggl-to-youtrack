import { exportTimeEntries, getDateRanges } from "./exportModule";

const main = async () => {
  await exportTimeEntries({
    dateRange: getDateRanges.thisMonth(),
    outputFileName: "output_this_month.csv",
    periodName: "this month"
  });
};

main();
