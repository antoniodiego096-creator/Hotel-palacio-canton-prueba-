import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
  Modal,
  TextInput,
} from "react-native";
import { Picker } from '@react-native-picker/picker';
import { MaterialIcons } from "@expo/vector-icons";
import { db, auth } from "../../../firebase/config";
import {
  collection,
  getDocs,
  query,
  orderBy,
  onSnapshot,
  doc,
  updateDoc,
  deleteDoc,
} from "firebase/firestore";

const { width } = Dimensions.get('window');

export default function InventarioGerenciaScreen() {
  const [inventarios, setInventarios] = useState({
    recepcion: [],
    camarista: [],
    mantenimiento: [],
    general: []
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userRole, setUserRole] = useState("gerente"); // Temporal para testing
  const [activeTab, setActiveTab] = useState("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedDepartment, setSelectedDepartment] = useState("all");
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [editCantidad, setEditCantidad] = useState("");

  // Categorías por departamento
  const categoriasPorDepartamento = {
    recepcion: [
      "Aparatos telefónicos",
      "Computadoras / Equipos de oficina",
      "Productos de limpieza",
      "Llaves y tarjetas",
      "Controles remotos (TV / Aire)",
      "Mobiliario y decoración",
      "Papelería y suministros",
      "Otros"
    ],
    camarista: [
      "Productos de limpieza",
      "Sábanas / Toallas",
      "Artículos de baño",
      "Amenidades",
      "Desechables",
      "Otros"
    ],
    mantenimiento: [
      "Herramientas eléctricas",
      "Herramientas manuales",
      "Materiales eléctricos",
      "Fontanería y tuberías",
      "Pinturas y acabados",
      "Cerraduras y herrajes",
      "Refacciones HVAC",
      "Materiales de construcción",
      "Equipo de seguridad",
      "Limpieza técnica",
      "Suministros generales"
    ],
    general: [
      "Suministros generales",
      "Equipos compartidos",
      "Materiales de oficina",
      "Otros"
    ]
  };

  const departamentos = [
    { key: "recepcion", label: "Recepción", icon: "desktop-windows", color: "#1976d2" },
    { key: "camarista", label: "Limpieza", icon: "cleaning-services", color: "#00796b" },
    { key: "mantenimiento", label: "Mantenimiento", icon: "handyman", color: "#ed6c02" },
    { key: "general", label: "General", icon: "business", color: "#7b1fa2" }
  ];

  // Verificar permisos de gerencia
  const isManager = () => {
    return userRole === "gerente" || userRole === "encargada" || userRole === "administrador";
  };

  useEffect(() => {
    cargarInventarios();
    setupRealtimeListeners();

    // Timeout de seguridad
    const timeout = setTimeout(() => {
      if (loading) {
        setLoading(false);
        Alert.alert("Info", "La carga está tardando más de lo esperado. Verifica tu conexión.");
      }
    }, 15000);

    return () => clearTimeout(timeout);
  }, []);

  const cargarInventarios = async () => {
    if (!isManager()) {
      Alert.alert("Sin permisos", "No tienes permisos de gerencia");
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const inventariosData = {
        recepcion: [],
        camarista: [],
        mantenimiento: [],
        general: []
      };

      // Cargar todos los inventarios en paralelo
      const promises = Object.keys(inventariosData).map(async (dept) => {
        try {
          const q = query(collection(db, `inventario_${dept}`), orderBy("nombre", "asc"));
          const snapshot = await getDocs(q);
          inventariosData[dept] = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
            departamento: dept,
            cantidad: doc.data().cantidad || 0,
            nombre: doc.data().nombre || "Sin nombre",
            categoria: doc.data().categoria || "Sin categoría"
          }));
          console.log(`✅ Inventario ${dept} cargado:`, inventariosData[dept].length, "items");
        } catch (error) {
          console.warn(`⚠️ Inventario ${dept} no disponible:`, error.message);
          inventariosData[dept] = [];
        }
      });

      await Promise.all(promises);
      setInventarios(inventariosData);

    } catch (error) {
      console.error("❌ Error cargando inventarios:", error);
      Alert.alert("Error", "No se pudieron cargar los inventarios: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const setupRealtimeListeners = () => {
    if (!isManager()) return;

    const unsubscribes = [];

    Object.keys(inventarios).forEach(dept => {
      try {
        const q = query(collection(db, `inventario_${dept}`), orderBy("nombre", "asc"));
        const unsubscribe = onSnapshot(q,
          (snapshot) => {
            const data = snapshot.docs.map(doc => ({
              id: doc.id,
              ...doc.data(),
              departamento: dept,
              cantidad: doc.data().cantidad || 0,
              nombre: doc.data().nombre || "Sin nombre",
              categoria: doc.data().categoria || "Sin categoría"
            }));

            setInventarios(prev => ({
              ...prev,
              [dept]: data
            }));
          },
          (error) => {
            console.error(`❌ Error en listener de ${dept}:`, error);
          }
        );

        unsubscribes.push(unsubscribe);
      } catch (error) {
        console.error(`❌ Error configurando listener para ${dept}:`, error);
      }
    });

    return () => unsubscribes.forEach(unsub => unsub());
  };

  const onRefresh = () => {
    setRefreshing(true);
    cargarInventarios().then(() => setRefreshing(false));
  };

  // Obtener todos los items consolidados
  const getAllItems = () => {
    return Object.values(inventarios).flat();
  };

  // Filtrar items según búsqueda y filtros
  const getFilteredItems = () => {
    let items = getAllItems();

    // Filtro por búsqueda
    if (searchQuery) {
      items = items.filter(item =>
        item.nombre?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.categoria?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.departamento?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Filtro por categoría
    if (selectedCategory !== "all") {
      items = items.filter(item => item.categoria === selectedCategory);
    }

    // Filtro por departamento
    if (selectedDepartment !== "all") {
      items = items.filter(item => item.departamento === selectedDepartment);
    }

    return items;
  };

  // Estadísticas generales
  const getStats = () => {
    const allItems = getAllItems();
    const stats = {
      totalItems: allItems.length,
      totalArticulos: allItems.reduce((sum, item) => sum + (item.cantidad || 0), 0),
      bajoStock: allItems.filter(item => item.cantidad <= 5).length,
      agotados: allItems.filter(item => item.cantidad === 0).length,
      departamentos: Object.keys(inventarios).length,
      categoriasUnicas: [...new Set(allItems.map(item => item.categoria))].length
    };

    // Stats por departamento
    stats.porDepartamento = {};
    Object.keys(inventarios).forEach(dept => {
      const deptItems = inventarios[dept];
      stats.porDepartamento[dept] = {
        total: deptItems.length,
        articulos: deptItems.reduce((sum, item) => sum + (item.cantidad || 0), 0),
        bajoStock: deptItems.filter(item => item.cantidad <= 5).length,
        agotados: deptItems.filter(item => item.cantidad === 0).length
      };
    });

    return stats;
  };

  const handleQuickUpdate = async (item, newCantidad) => {
    if (!isManager()) {
      Alert.alert("Sin permisos", "Solo gerencia puede modificar inventarios");
      return;
    }

    try {
      const ref = doc(db, `inventario_${item.departamento}`, item.id);
      await updateDoc(ref, {
        cantidad: newCantidad,
        ultimaModificacion: new Date(),
        modificadoPor: auth.currentUser?.uid || ""
      });
    } catch (error) {
      console.error("❌ Error actualizando cantidad:", error);
      Alert.alert("Error", "No se pudo actualizar la cantidad: " + error.message);
    }
  };

  const handleDelete = async (item) => {
    if (!isManager()) {
      Alert.alert("Sin permisos", "Solo gerencia puede eliminar artículos");
      return;
    }

    Alert.alert(
      "Confirmar eliminación",
      `¿Eliminar "${item.nombre}" del inventario de ${item.departamento}?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteDoc(doc(db, `inventario_${item.departamento}`, item.id));
              Alert.alert("✅ Éxito", "Artículo eliminado correctamente");
            } catch (error) {
              console.error("❌ Error eliminando artículo:", error);
              Alert.alert("Error", "No se pudo eliminar el artículo: " + error.message);
            }
          }
        }
      ]
    );
  };

  const openEditModal = (item) => {
    if (!isManager()) return;
    setEditingItem(item);
    setEditCantidad(item.cantidad.toString());
    setEditModalVisible(true);
  };

  const handleEditUpdate = async () => {
    if (!editingItem || isNaN(parseInt(editCantidad)) || parseInt(editCantidad) < 0) {
      Alert.alert("Error", "Cantidad inválida");
      return;
    }

    try {
      const ref = doc(db, `inventario_${editingItem.departamento}`, editingItem.id);
      await updateDoc(ref, {
        cantidad: parseInt(editCantidad),
        ultimaModificacion: new Date(),
        modificadoPor: auth.currentUser?.uid || ""
      });
      setEditModalVisible(false);
      setEditingItem(null);
      Alert.alert("✅ Éxito", "Cantidad actualizada correctamente");
    } catch (error) {
      console.error("❌ Error actualizando artículo:", error);
      Alert.alert("Error", "No se pudo actualizar el artículo: " + error.message);
    }
  };

  const getQuantityColor = (cantidad) => {
    if (cantidad === 0) return "#f44336";
    if (cantidad <= 3) return "#ff9800";
    if (cantidad <= 10) return "#ffeb3b";
    return "#4caf50";
  };

  const getDepartmentIcon = (dept) => {
    const deptInfo = departamentos.find(d => d.key === dept);
    return deptInfo ? deptInfo.icon : "inventory";
  };

  const getDepartmentColor = (dept) => {
    const deptInfo = departamentos.find(d => d.key === dept);
    return deptInfo ? deptInfo.color : "#666";
  };

  const StatCard = ({ title, value, icon, color, subtitle }) => (
    <View style={[styles.statCard, { borderLeftColor: color }]}>
      <View style={styles.statHeader}>
        <MaterialIcons name={icon} size={24} color={color} />
        <Text style={styles.statValue}>{value}</Text>
      </View>
      <Text style={styles.statTitle}>{title}</Text>
      {subtitle && <Text style={styles.statSubtitle}>{subtitle}</Text>}
    </View>
  );

  const DepartmentCard = ({ dept }) => {
    const stats = getStats().porDepartamento[dept.key] || { total: 0, articulos: 0, bajoStock: 0, agotados: 0 };
    const deptInfo = departamentos.find(d => d.key === dept.key);

    return (
      <TouchableOpacity
        style={[styles.deptCard, { borderLeftColor: deptInfo.color }]}
        onPress={() => {
          setSelectedDepartment(dept.key);
          setActiveTab("inventario");
        }}
      >
        <View style={styles.deptHeader}>
          <MaterialIcons name={deptInfo.icon} size={28} color={deptInfo.color} />
          <View style={styles.deptInfo}>
            <Text style={styles.deptName}>{deptInfo.label}</Text>
            <Text style={styles.deptStats}>{stats.total} artículos</Text>
          </View>
          <MaterialIcons name="chevron-right" size={20} color="#666" />
        </View>

        <View style={styles.deptDetails}>
          <View style={styles.deptStat}>
            <Text style={styles.deptStatValue}>{stats.articulos}</Text>
            <Text style={styles.deptStatLabel}>Total</Text>
          </View>
          <View style={styles.deptStat}>
            <Text style={[styles.deptStatValue, { color: stats.bajoStock > 0 ? "#ff9800" : "#4caf50" }]}>
              {stats.bajoStock}
            </Text>
            <Text style={styles.deptStatLabel}>Bajo Stock</Text>
          </View>
          <View style={styles.deptStat}>
            <Text style={[styles.deptStatValue, { color: stats.agotados > 0 ? "#f44336" : "#4caf50" }]}>
              {stats.agotados}
            </Text>
            <Text style={styles.deptStatLabel}>Agotados</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const InventoryItem = ({ item }) => (
    <View style={[styles.itemCard, { borderLeftColor: getDepartmentColor(item.departamento) }]}>
      <View style={styles.itemHeader}>
        <MaterialIcons
          name={getDepartmentIcon(item.departamento)}
          size={24}
          color={getDepartmentColor(item.departamento)}
        />
        <View style={styles.itemInfo}>
          <Text style={styles.itemName}>{item.nombre}</Text>
          <View style={styles.itemMeta}>
            <Text style={styles.itemCategory}>{item.categoria}</Text>
            <Text style={styles.itemDepartment}>• {item.departamento}</Text>
          </View>
          {item.ubicacion && (
            <Text style={styles.itemLocation}>📍 {item.ubicacion}</Text>
          )}
        </View>
        <Text style={[styles.itemQuantity, { color: getQuantityColor(item.cantidad) }]}>
          {item.cantidad} unidades
        </Text>
      </View>

      {isManager() && (
        <View style={styles.itemActions}>
          <TouchableOpacity
            style={styles.quantityBtn}
            onPress={() => handleQuickUpdate(item, Math.max(0, item.cantidad - 1))}
          >
            <MaterialIcons name="remove" size={18} color="#fff" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.editBtn}
            onPress={() => openEditModal(item)}
          >
            <MaterialIcons name="edit" size={16} color="#fff" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quantityBtn}
            onPress={() => handleQuickUpdate(item, item.cantidad + 1)}
          >
            <MaterialIcons name="add" size={18} color="#fff" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.deleteBtn}
            onPress={() => handleDelete(item)}
          >
            <MaterialIcons name="delete" size={16} color="#fff" />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1e3a8a" />
        <Text style={styles.loadingText}>Cargando inventarios...</Text>
      </View>
    );
  }

  const stats = getStats();
  const filteredItems = getFilteredItems();

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <View>
            <Text style={styles.headerTitle}>📊 Dashboard de Inventarios</Text>
            <Text style={styles.headerSubtitle}>Vista consolidada - Gerencia</Text>
          </View>
          <MaterialIcons name="dashboard" size={32} color="#fff" />
        </View>
      </View>

      {/* Tabs de Navegación */}
      <View style={styles.tabsContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === "overview" && styles.tabActive]}
          onPress={() => setActiveTab("overview")}
        >
          <MaterialIcons
            name="dashboard"
            size={20}
            color={activeTab === "overview" ? "#fff" : "#666"}
          />
          <Text style={[styles.tabText, activeTab === "overview" && styles.tabTextActive]}>
            Resumen
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === "inventario" && styles.tabActive]}
          onPress={() => setActiveTab("inventario")}
        >
          <MaterialIcons
            name="inventory"
            size={20}
            color={activeTab === "inventario" ? "#fff" : "#666"}
          />
          <Text style={[styles.tabText, activeTab === "inventario" && styles.tabTextActive]}>
            Inventario
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        {activeTab === "overview" ? (
          /* VISTA RESUMEN */
          <>
            {/* Estadísticas Generales */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>📈 Estadísticas Generales</Text>
              <View style={styles.statsGrid}>
                <StatCard
                  title="Total Artículos"
                  value={stats.totalItems}
                  icon="inventory"
                  color="#1976d2"
                  subtitle="En todos los departamentos"
                />
                <StatCard
                  title="Unidades Totales"
                  value={stats.totalArticulos}
                  icon="layers"
                  color="#00796b"
                  subtitle="Stock total"
                />
                <StatCard
                  title="Bajo Stock"
                  value={stats.bajoStock}
                  icon="warning"
                  color="#ff9800"
                  subtitle="Necesitan atención"
                />
                <StatCard
                  title="Agotados"
                  value={stats.agotados}
                  icon="error"
                  color="#f44336"
                  subtitle="Urgente reabastecer"
                />
              </View>
            </View>

            {/* Departamentos */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>🏢 Departamentos</Text>
              {departamentos.map(dept => (
                <DepartmentCard key={dept.key} dept={dept} />
              ))}
            </View>

            {/* Alertas Importantes */}
            {(stats.agotados > 0 || stats.bajoStock > 0) && (
              <View style={styles.alertSection}>
                <MaterialIcons name="notifications" size={24} color="#f44336" />
                <View style={styles.alertContent}>
                  <Text style={styles.alertTitle}>⚠️ Alertas de Inventario</Text>
                  <Text style={styles.alertText}>
                    {stats.agotados > 0 && `${stats.agotados} productos agotados • `}
                    {stats.bajoStock > 0 && `${stats.bajoStock} con stock bajo`}
                  </Text>
                </View>
              </View>
            )}
          </>
        ) : (
          /* VISTA INVENTARIO DETALLADO */
          <>
            {/* Filtros y Búsqueda */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>🔍 Buscar y Filtrar</Text>

              <TextInput
                style={styles.searchInput}
                placeholder="Buscar por nombre, categoría o departamento..."
                value={searchQuery}
                onChangeText={setSearchQuery}
              />

              <View style={styles.filtersRow}>
                <View style={styles.filterGroup}>
                  <Text style={styles.filterLabel}>Departamento</Text>
                  <View style={styles.pickerWrapper}>
                    <Picker
                      selectedValue={selectedDepartment}
                      onValueChange={setSelectedDepartment}
                      style={styles.picker}
                    >
                      <Picker.Item label="Todos los departamentos" value="all" />
                      {departamentos.map(dept => (
                        <Picker.Item key={dept.key} label={dept.label} value={dept.key} />
                      ))}
                    </Picker>
                  </View>
                </View>

                <View style={styles.filterGroup}>
                  <Text style={styles.filterLabel}>Categoría</Text>
                  <View style={styles.pickerWrapper}>
                    <Picker
                      selectedValue={selectedCategory}
                      onValueChange={setSelectedCategory}
                      style={styles.picker}
                    >
                      <Picker.Item label="Todas las categorías" value="all" />
                      {Array.from(new Set(Object.values(categoriasPorDepartamento).flat()))
                        .map(cat => (
                          <Picker.Item key={cat} label={cat} value={cat} />
                        ))
                      }
                    </Picker>
                  </View>
                </View>
              </View>

              <Text style={styles.resultsInfo}>
                {filteredItems.length} artículos encontrados
                {(searchQuery || selectedCategory !== "all" || selectedDepartment !== "all") && " con filtros aplicados"}
              </Text>
            </View>

            {/* Lista de Inventario */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>
                📦 Inventario Consolidado
              </Text>

              {filteredItems.length === 0 ? (
                <View style={styles.emptyState}>
                  <MaterialIcons name="search-off" size={48} color="#ccc" />
                  <Text style={styles.emptyText}>No se encontraron artículos</Text>
                  <Text style={styles.emptySubtext}>
                    {searchQuery || selectedCategory !== "all" || selectedDepartment !== "all"
                      ? "Intenta con otros filtros de búsqueda"
                      : "No hay artículos en los inventarios"
                    }
                  </Text>
                </View>
              ) : (
                filteredItems.map(item => (
                  <InventoryItem key={`${item.departamento}-${item.id}`} item={item} />
                ))
              )}
            </View>
          </>
        )}

        <View style={styles.bottomSpace} />
      </ScrollView>

      {/* Modal de Edición */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={editModalVisible}
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Editar Cantidad</Text>
            <Text style={styles.modalItemName}>{editingItem?.nombre}</Text>
            <Text style={styles.modalItemCategory}>
              {editingItem?.categoria} • {editingItem?.departamento}
            </Text>

            <TextInput
              style={styles.modalInput}
              placeholder="Nueva cantidad"
              keyboardType="numeric"
              value={editCantidad}
              onChangeText={setEditCantidad}
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.cancelBtn]}
                onPress={() => setEditModalVisible(false)}
              >
                <Text style={styles.modalBtnText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalBtn, styles.confirmBtn]}
                onPress={handleEditUpdate}
              >
                <Text style={styles.modalBtnText}>Actualizar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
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
    paddingBottom: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: "#dbeafe",
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginTop: -20,
    borderRadius: 12,
    padding: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  tabActive: {
    backgroundColor: '#1e3a8a',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  tabTextActive: {
    color: '#fff',
  },
  scrollView: {
    flex: 1,
  },
  section: {
    backgroundColor: '#fff',
    margin: 20,
    marginBottom: 16,
    padding: 20,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  statCard: {
    width: (width - 80) / 2,
    backgroundColor: '#f8fafc',
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
    marginBottom: 12,
  },
  statHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1e293b',
  },
  statTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 2,
  },
  statSubtitle: {
    fontSize: 11,
    color: '#6b7280',
  },
  deptCard: {
    backgroundColor: '#f8fafc',
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
    marginBottom: 12,
  },
  deptHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  deptInfo: {
    flex: 1,
    marginLeft: 12,
  },
  deptName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 2,
  },
  deptStats: {
    fontSize: 12,
    color: '#6b7280',
  },
  deptDetails: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    paddingTop: 12,
  },
  deptStat: {
    alignItems: 'center',
  },
  deptStatValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 2,
  },
  deptStatLabel: {
    fontSize: 10,
    color: '#6b7280',
  },
  alertSection: {
    flexDirection: 'row',
    backgroundColor: '#ffebee',
    margin: 20,
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#f44336',
    alignItems: 'center',
  },
  alertContent: {
    flex: 1,
    marginLeft: 12,
  },
  alertTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#c62828',
    marginBottom: 4,
  },
  alertText: {
    fontSize: 14,
    color: '#c62828',
    lineHeight: 18,
  },
  searchInput: {
    backgroundColor: '#f9fafb',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    fontSize: 14,
  },
  filtersRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  filterGroup: {
    flex: 1,
  },
  filterLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 6,
  },
  pickerWrapper: {
    backgroundColor: '#f9fafb',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    overflow: 'hidden',
  },
  picker: {
    height: 44,
  },
  resultsInfo: {
    fontSize: 12,
    color: '#6b7280',
    fontStyle: 'italic',
    textAlign: 'center',
  },
  itemCard: {
    backgroundColor: '#f8fafc',
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
    marginBottom: 12,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  itemInfo: {
    flex: 1,
    marginLeft: 12,
  },
  itemName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 4,
  },
  itemMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  itemCategory: {
    fontSize: 12,
    color: '#6b7280',
    marginRight: 8,
  },
  itemDepartment: {
    fontSize: 12,
    color: '#9ca3af',
    textTransform: 'capitalize',
  },
  itemLocation: {
    fontSize: 11,
    color: '#6b7280',
  },
  itemQuantity: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  itemActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  quantityBtn: {
    backgroundColor: "#0288d1",
    padding: 8,
    borderRadius: 6,
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  editBtn: {
    backgroundColor: "#ff9800",
    padding: 8,
    borderRadius: 6,
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  deleteBtn: {
    backgroundColor: "#d32f2f",
    padding: 8,
    borderRadius: 6,
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyState: {
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    fontSize: 16,
    color: '#6b7280',
    marginTop: 12,
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: 14,
    color: '#9ca3af',
    textAlign: 'center',
    marginTop: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#fff',
    padding: 24,
    borderRadius: 16,
    width: '100%',
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1e3a8a',
    marginBottom: 8,
    textAlign: 'center',
  },
  modalItemName: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 4,
    color: '#333',
  },
  modalItemCategory: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
    color: '#666',
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 20,
    textAlign: 'center',
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  modalBtn: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    marginHorizontal: 6,
    alignItems: 'center',
  },
  cancelBtn: {
    backgroundColor: '#757575',
  },
  confirmBtn: {
    backgroundColor: '#1e3a8a',
  },
  modalBtnText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  bottomSpace: {
    height: 20,
  },
});