"use client";

import { useState, useMemo } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shadcn/components/ui/card";
import { Badge } from "@/shadcn/components/ui/badge";
import { Button } from "@/shadcn/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shadcn/components/ui/select";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import FechaHoraActual from "./FechaHoraActual";

const DATOS_REPORTES = {
  ventas: [
    { mes: "Ene", ventas: 45, meta: 50, crecimiento: 12 },
    { mes: "Feb", ventas: 52, meta: 55, crecimiento: 15 },
    { mes: "Mar", ventas: 38, meta: 60, crecimiento: -5 },
    { mes: "Abr", ventas: 67, meta: 65, crecimiento: 28 },
    { mes: "May", ventas: 71, meta: 70, crecimiento: 32 },
    { mes: "Jun", ventas: 84, meta: 75, crecimiento: 41 },
  ],
  productos: [
    { producto: "Laptop Dell", ventas: 120, ingresos: 144000 },
    { producto: "iPhone 15", ventas: 85, ingresos: 84915 },
    { producto: "Monitor 4K", ventas: 65, ingresos: 29250 },
    { producto: "Silla Ergonómica", ventas: 42, ingresos: 14700 },
    { producto: "Teclado Mecánico", ventas: 78, ingresos: 9360 },
  ],
  categorias: [
    { name: "Tecnología", value: 65, color: "#8b5cf6" },
    { name: "Oficina", value: 25, color: "#10b981" },
    { name: "Hogar", value: 10, color: "#f59e0b" },
  ],
  tendencias: [
    { semana: "Sem 1", visitas: 1200, conversiones: 45, tasa: 3.8 },
    { semana: "Sem 2", visitas: 1350, conversiones: 52, tasa: 3.9 },
    { semana: "Sem 3", visitas: 1100, conversiones: 38, tasa: 3.5 },
    { semana: "Sem 4", visitas: 1650, conversiones: 67, tasa: 4.1 },
  ],
};

const TIPOS_REPORTE = [
  {
    id: "ventas",
    nombre: "Ventas",
    icono: "📊",
    color: "from-blue-500 to-cyan-500",
  },
  {
    id: "productos",
    nombre: "Productos",
    icono: "📦",
    color: "from-emerald-500 to-green-500",
  },
  {
    id: "categorias",
    nombre: "Categorías",
    icono: "🏷️",
    color: "from-violet-500 to-purple-500",
  },
  {
    id: "tendencias",
    nombre: "Tendencias",
    icono: "📈",
    color: "from-amber-500 to-orange-500",
  },
];

const ReportesDinamicos = () => {
  const [tipoReporte, setTipoReporte] = useState("ventas");
  const [rangoTiempo, setRangoTiempo] = useState("6m");

  const filtrarDatos = useMemo(() => {
    const datos = DATOS_REPORTES[tipoReporte] || [];
    if (tipoReporte === "ventas") {
      if (rangoTiempo === "3m") return datos.slice(-3);
      if (rangoTiempo === "6m") return datos.slice(-6);
    }
    return datos;
  }, [tipoReporte, rangoTiempo]);

  const metricasReporte = useMemo(() => {
    const datos = filtrarDatos;
    if (!datos.length) return { total: 0, promedio: 0, crecimiento: 0 };

    if (tipoReporte === "ventas") {
      const totalVentas = datos.reduce((sum, item) => sum + item.ventas, 0);
      const promedio = totalVentas / datos.length;
      const crecimiento =
        datos.length > 1
          ? ((datos[datos.length - 1].ventas - datos[0].ventas) /
              datos[0].ventas) *
            100
          : 0;
      return { total: totalVentas, promedio, crecimiento };
    }

    if (tipoReporte === "productos") {
      const totalIngresos = datos.reduce((sum, item) => sum + item.ingresos, 0);
      const promedio = totalIngresos / datos.length;
      return { total: totalIngresos, promedio, crecimiento: 0 };
    }

    return { total: 0, promedio: 0, crecimiento: 0 };
  }, [filtrarDatos, tipoReporte]);

  const renderGrafico = () => {
    const config = {
      ventas: { colors: ["#3b82f6", "#10b981"] },
      productos: { colors: ["#8b5cf6", "#10b981"] },
      categorias: { colors: ["#8b5cf6", "#10b981", "#f59e0b"] },
      tendencias: { colors: ["#3b82f6", "#10b981", "#f59e0b"] },
    };

    const currentConfig = config[tipoReporte] || config.ventas;

    switch (tipoReporte) {
      case "ventas":
        return (
          <ResponsiveContainer
            width="100%"
            height={220}
          >
            <LineChart data={filtrarDatos}>
              <CartesianGrid
                strokeDasharray="2 2"
                stroke="#f0f0f0"
              />
              <XAxis
                dataKey="mes"
                fontSize={11}
                stroke="#666"
              />
              <YAxis
                fontSize={11}
                stroke="#666"
              />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "10px" }} />
              <Line
                type="monotone"
                dataKey="ventas"
                stroke={currentConfig.colors[0]}
                strokeWidth={2}
                dot={{ r: 3 }}
                name="Ventas"
              />
              <Line
                type="monotone"
                dataKey="meta"
                stroke={currentConfig.colors[1]}
                strokeWidth={2}
                strokeDasharray="3 3"
                dot={{ r: 3 }}
                name="Meta"
              />
            </LineChart>
          </ResponsiveContainer>
        );

      case "productos":
        return (
          <ResponsiveContainer
            width="100%"
            height={220}
          >
            <BarChart data={filtrarDatos}>
              <CartesianGrid
                strokeDasharray="2 2"
                stroke="#f0f0f0"
              />
              <XAxis
                dataKey="producto"
                angle={-30}
                textAnchor="end"
                height={50}
                fontSize={11}
              />
              <YAxis fontSize={11} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "10px" }} />
              <Bar
                dataKey="ventas"
                fill={currentConfig.colors[0]}
                radius={[2, 2, 0, 0]}
                name="Unidades"
              />
              <Bar
                dataKey="ingresos"
                fill={currentConfig.colors[1]}
                radius={[2, 2, 0, 0]}
                name="Ingresos ($)"
              />
            </BarChart>
          </ResponsiveContainer>
        );

      case "categorias":
        return (
          <div className="flex items-center h-full">
            <div className="w-3/5">
              <ResponsiveContainer
                width="100%"
                height={220}
              >
                <PieChart>
                  <Pie
                    data={filtrarDatos}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    outerRadius={85}
                    innerRadius={45}
                    dataKey="value"
                  >
                    {filtrarDatos.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={entry.color}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="w-2/5 pl-4">
              <div className="space-y-2">
                {filtrarDatos.map((item, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-sm"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-gray-700">{item.name}</span>
                    </div>
                    <span className="font-medium text-gray-900">
                      {item.value}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );

      case "tendencias":
        return (
          <ResponsiveContainer
            width="100%"
            height={220}
          >
            <LineChart data={filtrarDatos}>
              <CartesianGrid
                strokeDasharray="2 2"
                stroke="#f0f0f0"
              />
              <XAxis
                dataKey="semana"
                fontSize={11}
              />
              <YAxis fontSize={11} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "10px" }} />
              <Line
                type="monotone"
                dataKey="visitas"
                stroke={currentConfig.colors[0]}
                strokeWidth={2}
                dot={{ r: 3 }}
                name="Visitas"
              />
              <Line
                type="monotone"
                dataKey="conversiones"
                stroke={currentConfig.colors[1]}
                strokeWidth={2}
                dot={{ r: 3 }}
                name="Conversiones"
              />
              <Line
                type="monotone"
                dataKey="tasa"
                stroke={currentConfig.colors[2]}
                strokeWidth={2}
                strokeDasharray="3 3"
                dot={{ r: 3 }}
                name="Tasa %"
              />
            </LineChart>
          </ResponsiveContainer>
        );

      default:
        return (
          <div className="text-xs text-gray-500 text-center py-8">
            Selecciona un tipo de reporte
          </div>
        );
    }
  };

  const reporteActual = TIPOS_REPORTE.find((r) => r.id === tipoReporte);

  return (
    <div className="min-h-screen bg-slate-50 p-1">
      <div className="w-full space-y-1">
        {/* HEADER COMPACTO */}
        <div className="flex items-center justify-between bg-white rounded p-1.5 shadow-sm border">
          <div className="flex items-center gap-3">
            <div
              className={`w-2 h-7 rounded bg-linear-to-r ${reporteActual?.color}`}
            />
            <div>
              <h1 className="text-sm font-bold text-gray-800">
                Dashboard Analítico
              </h1>
              <p className="text-xs text-gray-600">Reportes en tiempo real</p>
            </div>
            <Badge
              variant="secondary"
              className="text-xs h-5"
            >
              {filtrarDatos.length} registros
            </Badge>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
              <FechaHoraActual tipo="fecha" />
            </div>
            <div className="text-xs text-gray-500">
              <FechaHoraActual tipo="hora" />
            </div>
          </div>
        </div>

        {/* LAYOUT PRINCIPAL - AJUSTADO A 25% IZQUIERDA / 75% DERECHA */}
        <div className="grid grid-cols-1 xl:grid-cols-4 gap-1">
          {/* COLUMNA IZQUIERDA - AHORA 25% DEL ANCHO */}
          <div className="xl:col-span-1 space-y-1">
            {/* CONTROLES - MÁS ANCHOS */}
            <Card className="bg-white rounded border shadow-sm">
              <CardContent className="p-2 space-y-2">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-gray-700">
                    Tipo de Reporte
                  </label>
                  <Select
                    value={tipoReporte}
                    onValueChange={setTipoReporte}
                  >
                    <SelectTrigger className="h-7 text-xs bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-white border shadow-lg">
                      {TIPOS_REPORTE.map((tipo) => (
                        <SelectItem
                          key={tipo.id}
                          value={tipo.id}
                          className="text-xs"
                        >
                          {tipo.icono} {tipo.nombre}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-gray-700">
                    Rango de Tiempo
                  </label>
                  <Select
                    value={rangoTiempo}
                    onValueChange={setRangoTiempo}
                  >
                    <SelectTrigger className="h-7 text-xs bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-white border shadow-lg">
                      <SelectItem
                        value="3m"
                        className="text-xs"
                      >
                        Últimos 3 meses
                      </SelectItem>
                      <SelectItem
                        value="6m"
                        className="text-xs"
                      >
                        Últimos 6 meses
                      </SelectItem>
                      <SelectItem
                        value="12m"
                        className="text-xs"
                      >
                        Últimos 12 meses
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <Button className="w-full h-7 bg-[#00796b] hover:bg-[#00493b] text-white text-xs">
                  📥 Exportar Reporte
                </Button>
              </CardContent>
            </Card>

            {/* MÉTRICAS - MÁS ESPACIOSAS */}
            <Card className="bg-white rounded border shadow-sm">
              <CardContent className="p-2">
                <div className="grid grid-cols-2 gap-2">
                  <div className="text-center p-2 bg-blue-50 rounded border">
                    <div className="text-base font-bold text-blue-700">
                      {metricasReporte.total}
                    </div>
                    <div className="text-xs text-blue-600 font-medium">
                      Total General
                    </div>
                  </div>
                  <div className="text-center p-2 bg-green-50 rounded border">
                    <div className="text-base font-bold text-green-700">
                      {metricasReporte.promedio.toFixed(0)}
                    </div>
                    <div className="text-xs text-green-600 font-medium">
                      Promedio
                    </div>
                  </div>
                  <div className="text-center p-2 bg-orange-50 rounded border">
                    <div className="text-base font-bold text-orange-700">
                      {metricasReporte.crecimiento > 0 ? "+" : ""}
                      {metricasReporte.crecimiento.toFixed(1)}%
                    </div>
                    <div className="text-xs text-orange-600 font-medium">
                      Crecimiento
                    </div>
                  </div>
                  <div className="text-center p-2 bg-purple-50 rounded border">
                    <div className="text-base font-bold text-purple-700">
                      {filtrarDatos.length}
                    </div>
                    <div className="text-xs text-purple-600 font-medium">
                      Registros
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* DATOS DETALLADOS - MÁS ANCHOS Y MEJOR LEGIBILIDAD */}
            <Card className="bg-white rounded border shadow-sm">
              <CardContent className="p-2">
                <div className="overflow-x-auto max-h-[300px] [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b bg-gray-50">
                        {filtrarDatos.length > 0 &&
                          Object.keys(filtrarDatos[0]).map((key) => (
                            <th
                              key={key}
                              className="text-left p-2 font-medium text-gray-700 capitalize whitespace-nowrap"
                            >
                              {key}
                            </th>
                          ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filtrarDatos.map((fila, index) => (
                        <tr
                          key={index}
                          className="border-b hover:bg-gray-50"
                        >
                          {Object.values(fila).map((valor, cellIndex) => (
                            <td
                              key={cellIndex}
                              className="p-2 text-gray-600 whitespace-nowrap"
                            >
                              {typeof valor === "number"
                                ? valor.toLocaleString("es-CO", { useGrouping: "always" })
                                : valor}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* COLUMNA DERECHA - AHORA 75% DEL ANCHO */}
          <div className="xl:col-span-3">
            <Card className="bg-white rounded border shadow-sm h-full">
              <CardContent className="p-2">
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{reporteActual?.icono}</span>
                    <div>
                      <h3 className="text-sm font-bold text-gray-800">
                        {reporteActual?.nombre}
                      </h3>
                      <p className="text-xs text-gray-600">
                        Análisis visual detallado
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Badge
                      variant="outline"
                      className="text-xs h-5 bg-white"
                    >
                      {rangoTiempo === "3m"
                        ? "3 meses"
                        : rangoTiempo === "6m"
                        ? "6 meses"
                        : "12 meses"}
                    </Badge>
                    <Badge
                      variant="outline"
                      className="text-xs h-5 bg-white"
                    >
                      {filtrarDatos.length} puntos de datos
                    </Badge>
                  </div>
                </div>

                {/* GRÁFICO PRINCIPAL - LIGERAMENTE MÁS PEQUEÑO PARA COMPENSAR */}
                <div className="h-[230px]">{renderGrafico()}</div>

                {/* INSIGHTS - MANTENEMOS 6 COLUMNAS PERO CON MÁS ESPACIO */}
                {tipoReporte === "ventas" && (
                  <div className="grid grid-cols-6 gap-1 mt-2">
                    <div className="text-center p-1.5 bg-blue-50 rounded border text-xs">
                      <div className="font-bold text-blue-700">
                        {
                          filtrarDatos.reduce((max, item) =>
                            item.ventas > max.ventas ? item : max
                          ).mes
                        }
                      </div>
                      <div className="text-blue-600">Mejor mes</div>
                    </div>
                    <div className="text-center p-1.5 bg-green-50 rounded border text-xs">
                      <div className="font-bold text-green-700">
                        {
                          filtrarDatos.filter(
                            (item) => item.ventas >= item.meta
                          ).length
                        }
                        /{filtrarDatos.length}
                      </div>
                      <div className="text-green-600">Metas OK</div>
                    </div>
                    <div className="text-center p-1.5 bg-amber-50 rounded border text-xs">
                      <div className="font-bold text-amber-700">
                        {metricasReporte.crecimiento > 0 ? "📈" : "📉"}
                      </div>
                      <div className="text-amber-600">Tendencia</div>
                    </div>
                    <div className="text-center p-1.5 bg-purple-50 rounded border text-xs">
                      <div className="font-bold text-purple-700">
                        {Math.max(...filtrarDatos.map((d) => d.ventas))}
                      </div>
                      <div className="text-purple-600">Máximo</div>
                    </div>
                    <div className="text-center p-1.5 bg-red-50 rounded border text-xs">
                      <div className="font-bold text-red-700">
                        {Math.min(...filtrarDatos.map((d) => d.ventas))}
                      </div>
                      <div className="text-red-600">Mínimo</div>
                    </div>
                    <div className="text-center p-1.5 bg-indigo-50 rounded border text-xs">
                      <div className="font-bold text-indigo-700">
                        {Math.max(...filtrarDatos.map((d) => d.ventas)) -
                          Math.min(...filtrarDatos.map((d) => d.ventas))}
                      </div>
                      <div className="text-indigo-600">Rango</div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* FOOTER */}
        <div className="grid grid-cols-6 gap-1 text-xs text-gray-500 bg-white rounded p-1.5 border">
          <div className="text-center">
            🔄 Actualizado:{" "}
            <FechaHoraActual tipo="hora" />
          </div>
          <div className="text-center">📊 Sistema Principal</div>
          <div className="text-center">🎯 99.8% precisión</div>
          <div className="text-center">⏱️ 2s latencia</div>
          <div className="text-center">🔒 Datos seguros</div>
          <div className="text-center">v2.1.0</div>
        </div>
      </div>
    </div>
  );
};

export default ReportesDinamicos;
