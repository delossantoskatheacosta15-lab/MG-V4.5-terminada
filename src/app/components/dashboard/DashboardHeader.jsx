import Button from "@mui/material/Button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shadcn/components/ui/select";
import RefreshIcon from "@mui/icons-material/Refresh";
import FileDownloadIcon from "@mui/icons-material/FileDownload";

const DashboardHeader = ({
  onRefresh,
  timeRange,
  onTimeRangeChange,
  loading,
}) => {
  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-2 bg-white rounded p-2 border shadow-sm mb-1">
      <div className="flex items-center gap-2 flex-1 min-w-0">
        <div className="w-2 h-6 rounded bg-linear-to-r from-blue-500 to-cyan-500" />
        <h2 className="text-sm font-bold text-gray-800 truncate">DASHBOARD</h2>
        <div className="text-xs text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded hidden sm:block">
          {timeRange === "3m"
            ? "3 meses"
            : timeRange === "6m"
            ? "6 meses"
            : "12 meses"}
        </div>
      </div>

      <div className="flex items-center gap-2 w-full sm:w-auto">
        <div className="flex-1 sm:flex-none">
          <Select
            value={timeRange}
            onValueChange={onTimeRangeChange}
          >
            <SelectTrigger className="h-7 text-xs bg-white w-full sm:w-[120px]">
              <SelectValue placeholder="Período" />
            </SelectTrigger>
            <SelectContent className="bg-white border shadow-lg">
              <SelectItem
                value="3m"
                className="text-xs"
              >
                3 meses
              </SelectItem>
              <SelectItem
                value="6m"
                className="text-xs"
              >
                6 meses
              </SelectItem>
              <SelectItem
                value="12m"
                className="text-xs"
              >
                12 meses
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex gap-2">
          <Button
            title="Actualizar dashboard"
            variant="contained"
            startIcon={<RefreshIcon />}
            color="neutro"
            onClick={onRefresh}
            disabled={loading}
            sx={{
              minWidth: "auto",
              height: "28px",
              fontSize: "11px",
              padding: "0 12px",
            }}
          >
            {loading ? "..." : "Actualizar"}
          </Button>

          <Button
            title="Exportar reporte"
            variant="contained"
            startIcon={<FileDownloadIcon />}
            sx={{
              minWidth: "auto",
              height: "28px",
              fontSize: "11px",
              padding: "0 12px",
            }}
          >
            Exportar
          </Button>
        </div>
      </div>

      <div className="text-xs text-gray-500 sm:hidden w-full text-center border-t pt-1 mt-1">
        {timeRange === "3m"
          ? "3 meses"
          : timeRange === "6m"
          ? "6 meses"
          : "12 meses"}
      </div>
    </div>
  );
};

export default DashboardHeader;
