import type { TicketDesign } from "./ticketDesign";

const createPlainTicketDesign = (merchantName: string, plateNumber: string): TicketDesign => ({
  version: 1,
  shape: "ROUND_RECT",
  backgroundColor: "#FFFFFF",
  layers: [
    {
      id: "00000000-0000-4000-8000-000000000001",
      type: "TEXT",
      text: merchantName,
      x: 0.08,
      y: 0.4,
      width: 0.84,
      height: 0.095,
      order: 0,
      color: "#03090F",
      fontSize: 0.055,
      fontWeight: 700,
      textAlign: "center",
    },
    {
      id: "00000000-0000-4000-8000-000000000002",
      type: "TEXT",
      text: plateNumber.replace(/(\d{4})$/, " $1").trim(),
      x: 0.08,
      y: 0.5,
      width: 0.84,
      height: 0.08,
      order: 1,
      color: "#03090F",
      fontSize: 0.07,
      fontWeight: 700,
      textAlign: "center",
    },
  ],
});

export { createPlainTicketDesign };
