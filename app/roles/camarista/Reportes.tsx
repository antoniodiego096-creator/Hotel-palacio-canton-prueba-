import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Dimensions,
  RefreshControl,
  ActivityIndicator
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { db } from "../../../firebase/config";
import { collection, onSnapshot, query, where, orderBy } from "firebase/firestore";

const { width } = Dimensions.get('window');

export default function ReportesCamarista() {
  const [rooms, setRooms] = useState<any[]>([]);
  const [inventario, setInventario] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = () => {
    setLoading(true);

    const unsub1 = onSnapshot(collection(db, "rooms"), (snap) => {
      setRooms(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
      setRefreshing(false);
    });

    const unsub2 = onSnapshot(collection(db, "inventarioCamarista"), (snap) => {
      setInventario(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    return () => {
      unsub1();
      unsub2();
    };
  };

  const onRefresh = () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 1000);
  };

  // Cálculos de estadísticas
  const stats = {
    // Habitaciones
    totalLimpieza: rooms.filter(r => r.status === "limpieza").length,
    totalOcupadas: rooms.filter(r => r.status === "ocupado").length,
    totalLibres: rooms.filter(r => r.status === "libre").length,
    totalMantenimiento: rooms.filter(r => r.status === "mantenimiento").length,

    // Inventario
    totalInventario: inventario.reduce((sum, i) => sum + (i.cantidad || 0), 0),
    productosBajoStock: inventario.filter(i => i.cantidad <= 5).length,
    productosAgotados: inventario.filter(i => i.cantidad === 0).length,
    productosPorCategoria: inventario.reduce((acc, item) => {
      const cat = item.categoria || "Sin categoría";
      acc[cat] = (acc[cat] || 0) + (item.cantidad || 0);
      return acc;
    }, {} as any),

    // Métricas de eficiencia
    habitacionesCompletadasHoy: 0, // Puedes conectar con datos reales
    tiempoPromedioLimpieza: "45 min", // Ejemplo
    ratingLimpieza: "4.8" // Ejemplo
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

  const ProgressBar = ({ percentage, color, label }: any) => (
    <View style={styles.progressContainer}>
      <View style={styles.progressHeader}>
        <Text style={styles.progressLabel}>{label}</Text>
        <Text style={styles.progressPercentage}>{percentage}%</Text>
      </View>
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
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#00796b" />
        <Text style={styles.loaderText}>Cargando reportes...</Text>
      </View>
    );
  }

  const totalHabitaciones = rooms.length;
  const porcentajeLimpieza = totalHabitaciones > 0 ? Math.round((stats.totalLimpieza / totalHabitaciones) * 100) : 0;
  const porcentajeOcupadas = totalHabitaciones > 0 ? Math.round((stats.totalOcupadas / totalHabitaciones) * 100) : 0;

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.header}>📊 Dashboard de Limpieza</Text>

      {/* Resumen de Estado */}
      <View style={styles.overviewCard}>
        <Text style={styles.overviewTitle}>Estado General de Habitaciones</Text>
        <View style={styles.overviewStats}>
          <View style={styles.overviewStat}>
            <Text style={[styles.overviewNumber, { color: "#fdd835" }]}>{stats.totalLimpieza}</Text>
            <Text style={styles.overviewLabel}>En Limpieza</Text>
          </View>
          <View style={styles.overviewStat}>
            <Text style={[styles.overviewNumber, { color: "#e53935" }]}>{stats.totalOcupadas}</Text>
            <Text style={styles.overviewLabel}>Ocupadas</Text>
          </View>
          <View style={styles.overviewStat}>
            <Text style={[styles.overviewNumber, { color: "#43a047" }]}>{stats.totalLibres}</Text>
            <Text style={styles.overviewLabel}>Disponibles</Text>
          </View>
          <View style={styles.overviewStat}>
            <Text style={[styles.overviewNumber, { color: "#1e88e5" }]}>{stats.totalMantenimiento}</Text>
            <Text style={styles.overviewLabel}>Mantenimiento</Text>
          </View>
        </View>
      </View>

      {/* Progreso de Limpieza */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>🎯 Progreso de Hoy</Text>
        <ProgressBar
          percentage={porcentajeLimpieza}
          color="#fdd835"
          label="Habitaciones en limpieza"
        />
        <ProgressBar
          percentage={porcentajeOcupadas}
          color="#e53935"
          label="Habitaciones ocupadas"
        />

        <View style={styles.metricsGrid}>
          <View style={styles.metricItem}>
            <MaterialIcons name="check-circle" size={20} color="#4caf50" />
            <Text style={styles.metricValue}>{stats.habitacionesCompletadasHoy}</Text>
            <Text style={styles.metricLabel}>Completadas</Text>
          </View>
          <View style={styles.metricItem}>
            <MaterialIcons name="schedule" size={20} color="#ff9800" />
            <Text style={styles.metricValue}>{stats.tiempoPromedioLimpieza}</Text>
            <Text style={styles.metricLabel}>Tiempo promedio</Text>
          </View>
          <View style={styles.metricItem}>
            <MaterialIcons name="star" size={20} color="#ffd600" />
            <Text style={styles.metricValue}>{stats.ratingLimpieza}</Text>
            <Text style={styles.metricLabel}>Calificación</Text>
          </View>
        </View>
      </View>

      {/* Estadísticas de Limpieza */}
      <Text style={styles.sectionTitle}>🧹 Estado de Limpieza</Text>
      <View style={styles.statsGrid}>
        <StatCard
          title="En Proceso"
          value={stats.totalLimpieza}
          icon="cleaning-services"
          color="#fdd835"
          subtitle="Necesitan atención"
        />
        <StatCard
          title="Por Limpiar"
          value={stats.totalOcupadas}
          icon="hotel"
          color="#e53935"
          subtitle="Check-out pendiente"
        />
        <StatCard
          title="Listas"
          value={stats.totalLibres}
          icon="check-circle"
          color="#43a047"
          subtitle="Disponibles"
        />
        <StatCard
          title="En Reparación"
          value={stats.totalMantenimiento}
          icon="build"
          color="#1e88e5"
          subtitle="No disponibles"
        />
      </View>

      {/* Control de Inventario */}
      <Text style={styles.sectionTitle}>📦 Inventario de Limpieza</Text>
      <View style={styles.statsGrid}>
        <StatCard
          title="Total Productos"
          value={stats.totalInventario}
          icon="inventory"
          color="#ff5722"
          subtitle="Stock total"
        />
        <StatCard
          title="Bajo Stock"
          value={stats.productosBajoStock}
          icon="warning"
          color="#ff9800"
          subtitle="Necesitan reposición"
        />
        <StatCard
          title="Agotados"
          value={stats.productosAgotados}
          icon="error"
          color="#f44336"
          subtitle="Urgente reponer"
        />
        <StatCard
          title="Categorías"
          value={Object.keys(stats.productosPorCategoria).length}
          icon="category"
          color="#673ab7"
          subtitle="Tipos diferentes"
        />
      </View>

      {/* Distribución por Categorías */}
      {Object.keys(stats.productosPorCategoria).length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📋 Distribución por Categoría</Text>
          {Object.entries(stats.productosPorCategoria).map(([categoria, cantidad]) => (
            <View key={categoria} style={styles.categoryItem}>
              <Text style={styles.categoryName}>{categoria}</Text>
              <Text style={styles.categoryQuantity}>{cantidad} unidades</Text>
            </View>
          ))}
        </View>
      )}

      {/* Alertas Importantes */}
      {(stats.productosAgotados > 0 || stats.productosBajoStock > 0) && (
        <View style={styles.alertCard}>
          <MaterialIcons name="notifications" size={24} color="#f44336" />
          <View style={styles.alertContent}>
            <Text style={styles.alertTitle}>Alertas de Inventario</Text>
            <Text style={styles.alertText}>
              {stats.productosAgotados > 0 && `${stats.productosAgotados} productos agotados • `}
              {stats.productosBajoStock > 0 && `${stats.productosBajoStock} con stock bajo`}
            </Text>
          </View>
        </View>
      )}

      {/* Hábitos de Limpieza */}
      <View style={styles.tipsCard}>
        <MaterialIcons name="lightbulb" size={24} color="#ff9800" />
        <View style={styles.tipsContent}>
          <Text style={styles.tipsTitle}>💡 Tips de Eficiencia</Text>
          <Text style={styles.tipsText}>
            • Prioriza habitaciones con check-out temprano{"\n"}
            • Reporta inmediatamente daños o mantenimiento{"\n"}
            • Verifica stock antes de comenzar la limpieza
          </Text>
        </View>
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>
          🕒 Actualizado: {new Date().toLocaleString('es-MX')}
        </Text>
        <Text style={styles.footerNote}>
          Desliza hacia abajo para actualizar los datos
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
  loaderContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f8f9fa",
  },
  loaderText: {
    color: "#00796b",
    marginTop: 10,
    fontSize: 16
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
  // Overview Card
  overviewCard: {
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
  overviewTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 16,
    textAlign: "center",
  },
  overviewStats: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  overviewStat: {
    alignItems: "center",
    flex: 1,
  },
  overviewNumber: {
    fontSize: 20,
    fontWeight: "bold",
  },
  overviewLabel: {
    fontSize: 12,
    color: "#666",
    marginTop: 4,
    textAlign: "center",
  },
  // Section
  section: {
    backgroundColor: "#fff",
    padding: 20,
    borderRadius: 16,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  // Progress Bars
  progressContainer: {
    marginBottom: 16,
  },
  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  progressLabel: {
    fontSize: 14,
    color: "#333",
    fontWeight: "500",
  },
  progressPercentage: {
    fontSize: 14,
    color: "#666",
    fontWeight: "bold",
  },
  progressBar: {
    height: 8,
    backgroundColor: "#e0e0e0",
    borderRadius: 4,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 4,
  },
  // Metrics Grid
  metricsGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 16,
  },
  metricItem: {
    alignItems: "center",
    flex: 1,
  },
  metricValue: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#00796b",
    marginTop: 4,
  },
  metricLabel: {
    fontSize: 12,
    color: "#666",
    marginTop: 2,
    textAlign: "center",
  },
  // Stats Grid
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
  // Category List
  categoryItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  categoryName: {
    fontSize: 14,
    color: "#333",
    flex: 1,
  },
  categoryQuantity: {
    fontSize: 14,
    color: "#00796b",
    fontWeight: "500",
  },
  // Alert Card
  alertCard: {
    backgroundColor: "#ffebee",
    padding: 16,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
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
  // Tips Card
  tipsCard: {
    backgroundColor: "#fff8e1",
    padding: 16,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: "#ff9800",
  },
  tipsContent: {
    flex: 1,
    marginLeft: 12,
  },
  tipsTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#ff6f00",
    marginBottom: 8,
  },
  tipsText: {
    fontSize: 14,
    color: "#ff6f00",
    lineHeight: 20,
  },
  // Footer
  footer: {
    alignItems: "center",
    padding: 20,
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