import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Dimensions,
  RefreshControl
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { db } from "../../../firebase/config";
import { collection, onSnapshot, query, where } from "firebase/firestore";

const { width } = Dimensions.get('window');

export default function ReportesScreen() {
  const [reservas, setReservas] = useState<any[]>([]);
  const [inventario, setInventario] = useState<any[]>([]);
  const [habitaciones, setHabitaciones] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = () => {
    // Reservas
    const unsub1 = onSnapshot(collection(db, "reservas"), (snap) =>
      setReservas(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    );

    // Inventario
    const unsub2 = onSnapshot(collection(db, "inventario"), (snap) =>
      setInventario(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    );

    // Habitaciones
    const unsub3 = onSnapshot(collection(db, "rooms"), (snap) =>
      setHabitaciones(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    );

    return () => {
      unsub1();
      unsub2();
      unsub3();
    };
  };

  const onRefresh = () => {
    setRefreshing(true);
    // Recargar datos
    setTimeout(() => setRefreshing(false), 1000);
  };

  // Cálculos de estadísticas
  const stats = {
    // Habitaciones
    totalHabitaciones: habitaciones.length,
    habitacionesOcupadas: habitaciones.filter(r => r.status === "ocupado").length,
    habitacionesDisponibles: habitaciones.filter(r => r.status === "libre").length,
    habitacionesLimpieza: habitaciones.filter(r => r.status === "limpieza").length,
    habitacionesMantenimiento: habitaciones.filter(r => r.status === "mantenimiento").length,
    tasaOcupacion: habitaciones.length > 0 ?
      Math.round((habitaciones.filter(r => r.status === "ocupado").length / habitaciones.length) * 100) : 0,

    // Reservas
    totalReservas: reservas.length,
    reservasActivas: reservas.filter(r => r.status === "activa").length,
    reservasFinalizadas: reservas.filter(r => r.status === "finalizada").length,
    reservasHoy: reservas.filter(r => {
      const fecha = r.checkInDate?.toDate();
      return fecha && new Date().toDateString() === fecha.toDateString();
    }).length,

    // Inventario
    totalArticulos: inventario.reduce((sum, i) => sum + (i.cantidad || 0), 0),
    articulosBajoStock: inventario.filter(i => i.cantidad <= 5).length,
    articulosAgotados: inventario.filter(i => i.cantidad === 0).length,
    categoriasUnicas: [...new Set(inventario.map(i => i.categoria))].length,
  };

  const StatCard = ({ title, value, icon, color, subtitle, trend }: any) => (
    <View style={[styles.statCard, { borderLeftColor: color }]}>
      <View style={styles.statHeader}>
        <MaterialIcons name={icon} size={28} color={color} />
        <View style={styles.statValues}>
          <Text style={styles.statValue}>{value}</Text>
          {trend && <Text style={styles.trend}>{trend}</Text>}
        </View>
      </View>
      <Text style={styles.statTitle}>{title}</Text>
      {subtitle && <Text style={styles.statSubtitle}>{subtitle}</Text>}
    </View>
  );

  const ProgressBar = ({ percentage, color }: any) => (
    <View style={styles.progressBar}>
      <View
        style={[
          styles.progressFill,
          {
            width: `${percentage}%`,
            backgroundColor: color
          }
        ]}
      />
    </View>
  );

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.header}>📊 Dashboard de Reportes</Text>

      {/* Tarjeta de Ocupación Principal */}
      <View style={styles.occupancyCard}>
        <View style={styles.occupancyHeader}>
          <Text style={styles.occupancyTitle}>Ocupación del Hotel</Text>
          <Text style={styles.occupancyPercentage}>{stats.tasaOcupacion}%</Text>
        </View>
        <ProgressBar percentage={stats.tasaOcupacion} color="#00796b" />
        <View style={styles.occupancyStats}>
          <View style={styles.occupancyStat}>
            <Text style={styles.occupancyNumber}>{stats.habitacionesOcupadas}</Text>
            <Text style={styles.occupancyLabel}>Ocupadas</Text>
          </View>
          <View style={styles.occupancyStat}>
            <Text style={styles.occupancyNumber}>{stats.habitacionesDisponibles}</Text>
            <Text style={styles.occupancyLabel}>Disponibles</Text>
          </View>
          <View style={styles.occupancyStat}>
            <Text style={styles.occupancyNumber}>{stats.habitacionesLimpieza}</Text>
            <Text style={styles.occupancyLabel}>Limpieza</Text>
          </View>
          <View style={styles.occupancyStat}>
            <Text style={styles.occupancyNumber}>{stats.habitacionesMantenimiento}</Text>
            <Text style={styles.occupancyLabel}>Mantenimiento</Text>
          </View>
        </View>
      </View>

      {/* Estadísticas de Habitaciones */}
      <Text style={styles.sectionTitle}>🏨 Estado de Habitaciones</Text>
      <View style={styles.statsGrid}>
        <StatCard
          title="Total Habitaciones"
          value={stats.totalHabitaciones}
          icon="meeting-room"
          color="#00796b"
          subtitle="Capacidad total"
        />
        <StatCard
          title="Ocupación Actual"
          value={`${stats.tasaOcupacion}%`}
          icon="hotel"
          color="#4caf50"
          subtitle="Tasa de ocupación"
        />
      </View>

      {/* Estadísticas de Reservas */}
      <Text style={styles.sectionTitle}>📋 Reservas y Check-ins</Text>
      <View style={styles.statsGrid}>
        <StatCard
          title="Reservas Totales"
          value={stats.totalReservas}
          icon="book-online"
          color="#2196f3"
          subtitle="Historial completo"
        />
        <StatCard
          title="Reservas Activas"
          value={stats.reservasActivas}
          icon="assignment"
          color="#ff9800"
          subtitle="Check-ins pendientes"
        />
        <StatCard
          title="Check-ins Hoy"
          value={stats.reservasHoy}
          icon="today"
          color="#9c27b0"
          subtitle="Entradas de hoy"
        />
        <StatCard
          title="Reservas Finalizadas"
          value={stats.reservasFinalizadas}
          icon="check-circle"
          color="#4caf50"
          subtitle="Histórico completado"
        />
      </View>

      {/* Estadísticas de Inventario */}
      <Text style={styles.sectionTitle}>📦 Control de Inventario</Text>
      <View style={styles.statsGrid}>
        <StatCard
          title="Total Artículos"
          value={stats.totalArticulos}
          icon="inventory"
          color="#ff5722"
          subtitle="Stock total"
        />
        <StatCard
          title="Categorías"
          value={stats.categoriasUnicas}
          icon="category"
          color="#673ab7"
          subtitle="Tipos diferentes"
        />
        <StatCard
          title="Stock Bajo"
          value={stats.articulosBajoStock}
          icon="warning"
          color="#ff9800"
          subtitle="Necesitan reposición"
        />
        <StatCard
          title="Agotados"
          value={stats.articulosAgotados}
          icon="error"
          color="#f44336"
          subtitle="Urgente reponer"
        />
      </View>

      {/* Resumen Rápido */}
      <View style={styles.summaryCard}>
        <MaterialIcons name="insights" size={32} color="#00796b" />
        <View style={styles.summaryContent}>
          <Text style={styles.summaryTitle}>Resumen del Día</Text>
          <Text style={styles.summaryText}>
            {stats.habitacionesOcupadas} habitaciones ocupadas •
            {stats.reservasHoy} check-ins hoy •
            {stats.articulosBajoStock} artículos con stock bajo
          </Text>
        </View>
      </View>

      {/* Alertas Importantes */}
      {(stats.articulosAgotados > 0 || stats.articulosBajoStock > 0) && (
        <View style={styles.alertCard}>
          <MaterialIcons name="notifications" size={24} color="#f44336" />
          <View style={styles.alertContent}>
            <Text style={styles.alertTitle}>Alertas de Inventario</Text>
            <Text style={styles.alertText}>
              {stats.articulosAgotados > 0 && `${stats.articulosAgotados} artículos agotados • `}
              {stats.articulosBajoStock > 0 && `${stats.articulosBajoStock} con stock bajo`}
            </Text>
          </View>
        </View>
      )}

      {/* Pie de página informativo */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>
          📅 Actualizado: {new Date().toLocaleString('es-ES')}
        </Text>
        <Text style={styles.footerNote}>
          Los datos se actualizan automáticamente
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8f9fa",
    padding: 16
  },
  header: {
    fontSize: 28,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 20,
    color: "#004d40",
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#004d40",
    marginBottom: 16,
    marginTop: 8,
  },
  // Tarjeta de Ocupación
  occupancyCard: {
    backgroundColor: "#fff",
    padding: 20,
    borderRadius: 16,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
  occupancyHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  occupancyTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
  },
  occupancyPercentage: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#00796b",
  },
  progressBar: {
    height: 8,
    backgroundColor: "#e0e0e0",
    borderRadius: 4,
    overflow: "hidden",
    marginBottom: 16,
  },
  progressFill: {
    height: "100%",
    borderRadius: 4,
  },
  occupancyStats: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  occupancyStat: {
    alignItems: "center",
  },
  occupancyNumber: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
  },
  occupancyLabel: {
    fontSize: 12,
    color: "#666",
    marginTop: 4,
  },
  // Grid de Estadísticas
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  statCard: {
    width: (width - 48) / 2,
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderLeftWidth: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  statHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  statValues: {
    alignItems: "flex-end",
  },
  statValue: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#333",
  },
  trend: {
    fontSize: 12,
    color: "#4caf50",
    fontWeight: "600",
  },
  statTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
    marginBottom: 4,
  },
  statSubtitle: {
    fontSize: 12,
    color: "#666",
  },
  // Tarjetas especiales
  summaryCard: {
    backgroundColor: "#e3f2fd",
    padding: 16,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: "#2196f3",
  },
  summaryContent: {
    flex: 1,
    marginLeft: 12,
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#1565c0",
    marginBottom: 4,
  },
  summaryText: {
    fontSize: 14,
    color: "#1565c0",
    lineHeight: 18,
  },
  alertCard: {
    backgroundColor: "#ffebee",
    padding: 16,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: "#f44336",
  },
  alertContent: {
    flex: 1,
    marginLeft: 12,
  },
  alertTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#c62828",
    marginBottom: 4,
  },
  alertText: {
    fontSize: 14,
    color: "#c62828",
    lineHeight: 18,
  },
  footer: {
    alignItems: "center",
    padding: 16,
    marginTop: 8,
  },
  footerText: {
    fontSize: 12,
    color: "#666",
    marginBottom: 4,
  },
  footerNote: {
    fontSize: 10,
    color: "#999",
    fontStyle: "italic",
  },
});