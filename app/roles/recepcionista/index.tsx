import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
  Alert,
} from "react-native";
import { auth, db } from "../../../firebase/config";
import {
  doc,
  getDoc,
  collection,
  onSnapshot,
  query,
  where,
  getDocs,
  Timestamp
} from "firebase/firestore";
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from "expo-router";

const { width } = Dimensions.get('window');

export default function HomeRecepcionista() {
  const [userName, setUserName] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState({
    totalRooms: 0,
    occupied: 0,
    available: 0,
    cleaning: 0,
    maintenance: 0
  });
  const [todayReservations, setTodayReservations] = useState(0);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [weeklyData, setWeeklyData] = useState<number[]>([]);

  const router = useRouter();

  useEffect(() => {
    loadUserName();
    loadDashboardData();

    const unsubscribeRooms = onSnapshot(collection(db, "rooms"), () => {
      loadDashboardData();
    });

    const unsubscribeReservas = onSnapshot(collection(db, "reservas"), () => {
      loadDashboardData();
    });

    return () => {
      unsubscribeRooms();
      unsubscribeReservas();
    };
  }, []);

  const loadUserName = async () => {
    try {
      const user = auth.currentUser;
      if (user) {
        const userDoc = await getDoc(doc(db, "users", user.uid));
        if (userDoc.exists()) {
          const data = userDoc.data();
          setUserName(data.name || user.displayName || "Recepcionista");
        } else {
          setUserName(user.displayName || "Recepcionista");
        }
      }
    } catch (error) {
      console.error("Error cargando nombre del usuario:", error);
      setUserName("Recepcionista");
    }
  };

  const loadDashboardData = async () => {
    try {
      const roomsSnapshot = await getDocs(collection(db, "rooms"));
      const roomsData = roomsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

      const occupied = roomsData.filter(room => room.status === 'ocupado').length;
      const available = roomsData.filter(room => room.status === 'libre').length;
      const cleaning = roomsData.filter(room => room.status === 'limpieza').length;
      const maintenance = roomsData.filter(room => room.status === 'mantenimiento').length;

      setStats({
        totalRooms: roomsData.length,
        occupied,
        available,
        cleaning,
        maintenance
      });

      // Cargar reservas de hoy
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayEnd = new Date();
      todayEnd.setHours(23, 59, 59, 999);

      const reservasQuery = query(
        collection(db, "reservas"),
        where("checkInDate", ">=", Timestamp.fromDate(today)),
        where("checkInDate", "<=", Timestamp.fromDate(todayEnd))
      );

      const reservasSnapshot = await getDocs(reservasQuery);
      setTodayReservations(reservasSnapshot.size);

      loadAlerts(roomsData);
      loadWeeklyData();

    } catch (error) {
      console.error("Error cargando datos del dashboard:", error);
      Alert.alert("Error", "No se pudieron cargar los datos del dashboard");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const loadAlerts = (rooms: any[]) => {
    const alertsList = [];

    const cleaningAlerts = rooms.filter(room =>
      room.status === 'limpieza' && !room.assignedTo
    );
    if (cleaningAlerts.length > 0) {
      alertsList.push({
        type: 'limpieza',
        message: `${cleaningAlerts.length} habitación${cleaningAlerts.length > 1 ? 'es' : ''} necesita limpieza`,
        count: cleaningAlerts.length,
        icon: 'water',
        color: '#f59e0b',
        route: '/recepcionista/habitaciones'
      });
    }

    const maintenanceAlerts = rooms.filter(room =>
      room.status === 'mantenimiento'
    );
    if (maintenanceAlerts.length > 0) {
      alertsList.push({
        type: 'mantenimiento',
        message: `${maintenanceAlerts.length} habitación${maintenanceAlerts.length > 1 ? 'es' : ''} en mantenimiento`,
        count: maintenanceAlerts.length,
        icon: 'construct',
        color: '#8b5cf6',
        route: '/recepcionista/habitaciones'
      });
    }

    // Alertas de check-out (simuladas)
    if (stats.occupied > 0) {
      const checkoutCount = Math.min(3, stats.occupied);
      alertsList.push({
        type: 'checkout',
        message: `${checkoutCount} check-out${checkoutCount > 1 ? 's' : ''} pendiente${checkoutCount > 1 ? 's' : ''}`,
        count: checkoutCount,
        icon: 'log-out',
        color: '#ef4444',
        route: '/recepcionista/reservas'
      });
    }

    setAlerts(alertsList);
  };

  const loadWeeklyData = () => {
    const simulatedData = [65, 72, 68, 80, 85, 90, 78];
    setWeeklyData(simulatedData);
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadDashboardData();
  };

  const getOccupancyRate = () => {
    if (stats.totalRooms === 0) return 0;
    return Math.round((stats.occupied / stats.totalRooms) * 100);
  };

  const getOccupancyColor = (rate: number) => {
    if (rate >= 80) return '#dc2626';
    if (rate >= 60) return '#d97706';
    return '#16a34a';
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1e3a8a" />
        <Text style={styles.loadingText}>Cargando dashboard...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          colors={['#1e3a8a']}
          tintColor="#1e3a8a"
        />
      }
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <View>
            <Text style={styles.welcomeText}>Bienvenido(a)</Text>
            <Text style={styles.userName}>{userName}</Text>
            <Text style={styles.roleText}>Recepcionista</Text>
          </View>
          <View style={styles.dateContainer}>
            <Ionicons name="calendar" size={16} color="#dbeafe" />
            <Text style={styles.dateText}>
              {new Date().toLocaleDateString('es-ES', {
                weekday: 'long',
                day: 'numeric',
                month: 'long'
              })}
            </Text>
          </View>
        </View>
      </View>

      {/* Estadísticas Principales */}
      <View style={styles.mainStatsSection}>
        <Text style={styles.sectionTitle}>Resumen del Hotel</Text>
        <View style={styles.mainStatsCard}>
          <View style={styles.occupancyContainer}>
            <View style={styles.occupancyHeader}>
              <Ionicons name="bed" size={24} color="#3b82f6" />
              <Text style={styles.occupancyLabel}>Tasa de Ocupación</Text>
            </View>
            <Text style={styles.occupancyPercentage}>{getOccupancyRate()}%</Text>
            <Text style={styles.occupancySubtext}>
              {stats.occupied} de {stats.totalRooms} habitaciones ocupadas
            </Text>
            <View style={styles.occupancyBar}>
              <View
                style={[
                  styles.occupancyFill,
                  {
                    width: `${getOccupancyRate()}%`,
                    backgroundColor: getOccupancyColor(getOccupancyRate())
                  }
                ]}
              />
            </View>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.miniStat}>
              <Ionicons name="calendar" size={20} color="#16a34a" />
              <Text style={styles.miniStatNumber}>{todayReservations}</Text>
              <Text style={styles.miniStatLabel}>Reservas Hoy</Text>
            </View>
            <View style={styles.miniStat}>
              <Ionicons name="alert-circle" size={20} color="#ef4444" />
              <Text style={styles.miniStatNumber}>{alerts.length}</Text>
              <Text style={styles.miniStatLabel}>Alertas</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Estado de Habitaciones */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Estado de Habitaciones</Text>
        <View style={styles.roomsGrid}>
          <View style={[styles.roomStat, { backgroundColor: '#f0f9ff' }]}>
            <Ionicons name="bed" size={24} color="#0ea5e9" />
            <Text style={styles.roomStatNumber}>{stats.available}</Text>
            <Text style={styles.roomStatLabel}>Disponibles</Text>
          </View>
          <View style={[styles.roomStat, { backgroundColor: '#fef2f2' }]}>
            <Ionicons name="person" size={24} color="#ef4444" />
            <Text style={styles.roomStatNumber}>{stats.occupied}</Text>
            <Text style={styles.roomStatLabel}>Ocupadas</Text>
          </View>
          <View style={[styles.roomStat, { backgroundColor: '#fffbeb' }]}>
            <Ionicons name="water" size={24} color="#f59e0b" />
            <Text style={styles.roomStatNumber}>{stats.cleaning}</Text>
            <Text style={styles.roomStatLabel}>Limpieza</Text>
          </View>
          <View style={[styles.roomStat, { backgroundColor: '#faf5ff' }]}>
            <Ionicons name="construct" size={24} color="#8b5cf6" />
            <Text style={styles.roomStatNumber}>{stats.maintenance}</Text>
            <Text style={styles.roomStatLabel}>Mantenimiento</Text>
          </View>
        </View>
      </View>

      {/* Gráfica de Ocupación */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Ocupación Semanal</Text>
          <Text style={styles.sectionSubtitle}>Tendencia de 7 días</Text>
        </View>
        <View style={styles.chartContainer}>
          {weeklyData.map((value, index) => (
            <View key={index} style={styles.chartColumn}>
              <View style={styles.chartBarContainer}>
                <View
                  style={[
                    styles.chartBar,
                    {
                      height: `${value * 0.8}%`,
                      backgroundColor: getOccupancyColor(value)
                    }
                  ]}
                />
              </View>
              <Text style={styles.chartDay}>{['L', 'M', 'X', 'J', 'V', 'S', 'D'][index]}</Text>
              <Text style={styles.chartPercentage}>{value}%</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Alertas */}
      {alerts.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Alertas y Recordatorios</Text>
            <Ionicons name="notifications" size={20} color="#64748b" />
          </View>
          <View style={styles.alertsContainer}>
            {alerts.map((alert, index) => (
              <TouchableOpacity
                key={index}
                style={[styles.alertCard, { borderLeftColor: alert.color }]}
                onPress={() => router.push(alert.route)}
              >
                <View style={styles.alertIconContainer}>
                  <Ionicons name={alert.icon} size={20} color={alert.color} />
                </View>
                <View style={styles.alertContent}>
                  <Text style={styles.alertTitle}>{alert.message}</Text>
                  <Text style={styles.alertAction}>Toca para gestionar</Text>
                </View>
                <View style={[styles.alertBadge, { backgroundColor: alert.color }]}>
                  <Text style={styles.alertBadgeText}>{alert.count}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {/* Espacio al final */}
      <View style={styles.bottomSpace} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f8fafc",
  },
  loadingText: {
    marginTop: 12,
    color: "#64748b",
    fontSize: 16,
  },
  header: {
    backgroundColor: "#1e3a8a",
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 24,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  welcomeText: {
    fontSize: 16,
    color: "#dbeafe",
    marginBottom: 4,
  },
  userName: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 2,
  },
  roleText: {
    fontSize: 14,
    color: "#93c5fd",
    fontWeight: '500',
  },
  dateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 6,
  },
  dateText: {
    fontSize: 12,
    color: "#dbeafe",
    fontWeight: '500',
  },
  mainStatsSection: {
    padding: 20,
  },
  section: {
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginBottom: 16,
    padding: 20,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#64748b',
  },
  mainStatsCard: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  occupancyContainer: {
    marginBottom: 20,
  },
  occupancyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  occupancyLabel: {
    fontSize: 16,
    color: '#64748b',
    fontWeight: '500',
  },
  occupancyPercentage: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 4,
  },
  occupancySubtext: {
    fontSize: 14,
    color: '#94a3b8',
    marginBottom: 12,
  },
  occupancyBar: {
    height: 8,
    backgroundColor: '#e2e8f0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  occupancyFill: {
    height: '100%',
    borderRadius: 4,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 20,
  },
  miniStat: {
    alignItems: 'center',
    flex: 1,
  },
  miniStatNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1e293b',
    marginTop: 8,
    marginBottom: 4,
  },
  miniStatLabel: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
  },
  roomsGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  roomStat: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  roomStatNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1e293b',
    marginTop: 8,
    marginBottom: 4,
  },
  roomStatLabel: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
    textAlign: 'center',
  },
  alertsContainer: {
    gap: 8,
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
  },
  alertIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  alertContent: {
    flex: 1,
  },
  alertTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 2,
  },
  alertAction: {
    fontSize: 12,
    color: '#64748b',
  },
  alertBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  alertBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  chartContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 140,
    marginTop: 8,
  },
  chartColumn: {
    alignItems: 'center',
    flex: 1,
  },
  chartBarContainer: {
    height: 100,
    justifyContent: 'flex-end',
    marginBottom: 8,
  },
  chartBar: {
    width: 16,
    borderRadius: 8,
    minHeight: 8,
  },
  chartDay: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
    marginBottom: 4,
  },
  chartPercentage: {
    fontSize: 10,
    color: '#94a3b8',
    fontWeight: '500',
  },
  bottomSpace: {
    height: 20,
  },
});