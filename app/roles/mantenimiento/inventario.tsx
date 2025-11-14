import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  Platform,
  Modal,
  TouchableWithoutFeedback,
  Keyboard,
} from "react-native";
import { Picker } from "@react-native-picker/picker";
import { MaterialIcons } from "@expo/vector-icons";
import { collection, addDoc, onSnapshot, updateDoc, doc, deleteDoc, query, orderBy, where } from "firebase/firestore";
import { db, auth } from "../../../firebase/config";

// Función de alerta compatible con web y móvil
const showAlert = (title: string, message: string, onConfirm?: () => void) => {
  if (Platform.OS === 'web') {
    const result = window.confirm(`${title}\n\n${message}`);
    if (result && onConfirm) {
      onConfirm();
    }
  } else {
    Alert.alert(
      title,
      message,
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Aceptar", onPress: onConfirm }
      ]
    );
  }
};

// Función para mostrar mensajes simples
const showMessage = (title: string, message: string) => {
  if (Platform.OS === 'web') {
    alert(`${title}\n\n${message}`);
  } else {
    Alert.alert(title, message);
  }
};

export default function InventarioMantenimientoScreen() {
  const [nombre, setNombre] = useState("");
  const [cantidad, setCantidad] = useState("");
  const [categoria, setCategoria] = useState("");
  const [proveedor, setProveedor] = useState("");
  const [numeroParte, setNumeroParte] = useState("");
  const [ubicacion, setUbicacion] = useState("");
  const [items, setItems] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedLocation, setSelectedLocation] = useState("all");
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [editCantidad, setEditCantidad] = useState("");
  const [editUbicacion, setEditUbicacion] = useState("");
  const [userRole, setUserRole] = useState(null);

  // Categorías específicas del área de mantenimiento
  const categorias = [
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
  ];

  // Ubicaciones comunes en mantenimiento
  const ubicaciones = [
    "Almacén principal",
    "Taller de mantenimiento",
    "Sótano técnico",
    "Cuarto de máquinas",
    "Área de HVAC",
    "Vehículo de mantenimiento",
    "Estación de trabajo A",
    "Estación de trabajo B"
  ];

  // Obtener rol del usuario
  useEffect(() => {
    const fetchUserRole = async () => {
      if (!auth.currentUser) return;
      try {
        const userDoc = await getDoc(doc(db, "users", auth.currentUser.uid));
        if (userDoc.exists()) setUserRole(userDoc.data().role);
      } catch (error) {
        console.error("Error obteniendo rol:", error);
      }
    };
    fetchUserRole();
  }, []);

  // Verificar permisos de mantenimiento
  const hasMaintenancePermissions = () => {
    return userRole === "mantenimiento" || userRole === "encargada" || userRole === "administrador";
  };

  // --- Escuchar cambios con ordenamiento ---
  useEffect(() => {
    const q = query(collection(db, "inventario_mantenimiento"), orderBy("fecha", "desc"));
    const unsub = onSnapshot(q, (snapshot) => {
      setItems(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return unsub;
  }, []);

  // --- Filtrar items ---
  const filteredItems = items.filter(item => {
    const matchesSearch = item.nombre.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         item.categoria.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         item.numeroParte?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         item.proveedor?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === "all" || item.categoria === selectedCategory;
    const matchesLocation = selectedLocation === "all" || item.ubicacion === selectedLocation;
    return matchesSearch && matchesCategory && matchesLocation;
  });

  // --- Agregar producto ---
  const handleAdd = async () => {
    if (!nombre.trim() || !cantidad.trim() || !categoria || !ubicacion) {
      showMessage("Error", "Completa los campos obligatorios");
      return;
    }

    if (isNaN(parseInt(cantidad)) || parseInt(cantidad) <= 0) {
      showMessage("Error", "La cantidad debe ser un número válido");
      return;
    }

    try {
      await addDoc(collection(db, "inventario_mantenimiento"), {
        nombre: nombre.trim(),
        cantidad: parseInt(cantidad),
        categoria,
        ubicacion,
        proveedor: proveedor.trim() || "No especificado",
        numeroParte: numeroParte.trim() || "N/A",
        fecha: new Date(),
        creadoPor: auth.currentUser?.uid || "",
        ultimaModificacion: new Date(),
      });

      // Limpiar formulario
      setNombre("");
      setCantidad("");
      setCategoria("");
      setProveedor("");
      setNumeroParte("");
      setUbicacion("");

      showMessage("Éxito", "Artículo agregado al inventario de mantenimiento");
    } catch (error) {
      console.error("Error agregando artículo:", error);
      showMessage("Error", "No se pudo agregar el artículo");
    }
  };

  // --- Abrir modal de edición ---
  const openEditModal = (item: any) => {
    if (!hasMaintenancePermissions()) {
      showMessage("Sin permisos", "Solo personal de mantenimiento puede editar inventario");
      return;
    }

    setEditingItem(item);
    setEditCantidad(item.cantidad.toString());
    setEditUbicacion(item.ubicacion);
    setEditModalVisible(true);
  };

  // --- Actualizar cantidad y ubicación ---
  const handleUpdate = async () => {
    if (!editingItem || isNaN(parseInt(editCantidad)) || parseInt(editCantidad) < 0) {
      showMessage("Error", "Cantidad inválida");
      return;
    }

    try {
      await updateDoc(doc(db, "inventario_mantenimiento", editingItem.id), {
        cantidad: parseInt(editCantidad),
        ubicacion: editUbicacion,
        ultimaModificacion: new Date(),
        modificadoPor: auth.currentUser?.uid || ""
      });
      setEditModalVisible(false);
      setEditingItem(null);
      setEditCantidad("");
      setEditUbicacion("");
      showMessage("Éxito", "Artículo actualizado correctamente");
    } catch (error) {
      console.error("Error actualizando artículo:", error);
      showMessage("Error", "No se pudo actualizar el artículo");
    }
  };

  // --- Incrementar cantidad rápida ---
  const handleQuickIncrement = async (id: string, currentCantidad: number) => {
    if (!hasMaintenancePermissions()) {
      showMessage("Sin permisos", "Solo personal de mantenimiento puede modificar inventario");
      return;
    }

    try {
      await updateDoc(doc(db, "inventario_mantenimiento", id), {
        cantidad: currentCantidad + 1,
        ultimaModificacion: new Date(),
        modificadoPor: auth.currentUser?.uid || ""
      });
    } catch (error) {
      console.error("Error incrementando cantidad:", error);
      showMessage("Error", "No se pudo incrementar la cantidad");
    }
  };

  // --- Decrementar cantidad rápida ---
  const handleQuickDecrement = async (id: string, currentCantidad: number) => {
    if (!hasMaintenancePermissions()) {
      showMessage("Sin permisos", "Solo personal de mantenimiento puede modificar inventario");
      return;
    }

    if (currentCantidad <= 1) {
      showAlert(
        "Confirmar eliminación",
        "¿Eliminar este artículo del inventario?",
        async () => {
          await handleDelete(id);
        }
      );
      return;
    }

    try {
      await updateDoc(doc(db, "inventario_mantenimiento", id), {
        cantidad: currentCantidad - 1,
        ultimaModificacion: new Date(),
        modificadoPor: auth.currentUser?.uid || ""
      });
    } catch (error) {
      console.error("Error decrementando cantidad:", error);
      showMessage("Error", "No se pudo decrementar la cantidad");
    }
  };

  // --- Eliminar producto ---
  const handleDelete = async (id: string) => {
    if (!hasMaintenancePermissions()) {
      showMessage("Sin permisos", "Solo personal de mantenimiento puede eliminar artículos");
      return;
    }

    showAlert(
      "Confirmar eliminación",
      "¿Estás seguro de que quieres eliminar este artículo del inventario?",
      async () => {
        try {
          await deleteDoc(doc(db, "inventario_mantenimiento", id));
          showMessage("Éxito", "Artículo eliminado correctamente");
        } catch (error) {
          console.error("Error eliminando artículo:", error);
          showMessage("Error", "No se pudo eliminar el artículo");
        }
      }
    );
  };

  // --- Obtener color según cantidad ---
  const getQuantityColor = (cantidad: number) => {
    if (cantidad === 0) return "#f44336"; // Rojo - Agotado
    if (cantidad <= 3) return "#ff9800";  // Naranja - Stock bajo
    if (cantidad <= 10) return "#ffeb3b"; // Amarillo - Stock medio
    return "#4caf50"; // Verde - Stock suficiente
  };

  // --- Obtener icono según categoría ---
  const getCategoryIcon = (categoria: string) => {
    switch (categoria) {
      case "Herramientas eléctricas": return "build";
      case "Herramientas manuales": return "handyman";
      case "Materiales eléctricos": return "electrical-services";
      case "Fontanería y tuberías": return "plumbing";
      case "Pinturas y acabados": return "format-paint";
      case "Cerraduras y herrajes": return "lock";
      case "Refacciones HVAC": return "ac-unit";
      case "Materiales de construcción": return "architecture";
      case "Equipo de seguridad": return "security";
      case "Limpieza técnica": return "cleaning-services";
      case "Suministros generales": return "inventory";
      default: return "handyman";
    }
  };

  // --- Obtener ubicaciones únicas para el filtro ---
  const uniqueLocations = Array.from(new Set(items.map(item => item.ubicacion)));

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <ScrollView style={styles.container}>
        <View style={styles.header}>
          <MaterialIcons name="handyman" size={32} color="#fff" />
          <Text style={styles.headerTitle}>🔧 Inventario de Mantenimiento</Text>
          <Text style={styles.roleText}>Rol: {userRole || "Cargando..."}</Text>
        </View>

        {/* Formulario de agregar - Solo para mantenimiento */}
        {hasMaintenancePermissions() && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Agregar nuevo material/equipo</Text>

            <View style={styles.formRow}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Nombre del artículo *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ej: Taladro percutor, Cable eléctrico, etc."
                  value={nombre}
                  onChangeText={setNombre}
                />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Cantidad *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Cantidad"
                  keyboardType="numeric"
                  value={cantidad}
                  onChangeText={setCantidad}
                />
              </View>
            </View>

            <View style={styles.formRow}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Categoría *</Text>
                <View style={styles.pickerWrapper}>
                  <Picker
                    selectedValue={categoria}
                    onValueChange={setCategoria}
                    style={styles.picker}
                  >
                    <Picker.Item label="Selecciona categoría" value="" />
                    {categorias.map((cat) => (
                      <Picker.Item key={cat} label={cat} value={cat} />
                    ))}
                  </Picker>
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Ubicación *</Text>
                <View style={styles.pickerWrapper}>
                  <Picker
                    selectedValue={ubicacion}
                    onValueChange={setUbicacion}
                    style={styles.picker}
                  >
                    <Picker.Item label="Selecciona ubicación" value="" />
                    {ubicaciones.map((loc) => (
                      <Picker.Item key={loc} label={loc} value={loc} />
                    ))}
                  </Picker>
                </View>
              </View>
            </View>

            <View style={styles.formRow}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Proveedor</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Nombre del proveedor"
                  value={proveedor}
                  onChangeText={setProveedor}
                />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Número de parte</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Número de modelo/parte"
                  value={numeroParte}
                  onChangeText={setNumeroParte}
                />
              </View>
            </View>

            <TouchableOpacity style={styles.btnAdd} onPress={handleAdd}>
              <MaterialIcons name="add" size={20} color="#fff" />
              <Text style={styles.btnText}>Agregar al Inventario</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Filtros y Búsqueda */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Filtros y Búsqueda</Text>

          <TextInput
            style={styles.input}
            placeholder="🔍 Buscar por nombre, categoría, número de parte..."
            value={searchQuery}
            onChangeText={setSearchQuery}
          />

          <View style={styles.formRow}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Filtrar por categoría</Text>
              <View style={styles.pickerWrapper}>
                <Picker
                  selectedValue={selectedCategory}
                  onValueChange={setSelectedCategory}
                  style={styles.picker}
                >
                  <Picker.Item label="Todas las categorías" value="all" />
                  {categorias.map((cat) => (
                    <Picker.Item key={cat} label={cat} value={cat} />
                  ))}
                </Picker>
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Filtrar por ubicación</Text>
              <View style={styles.pickerWrapper}>
                <Picker
                  selectedValue={selectedLocation}
                  onValueChange={setSelectedLocation}
                  style={styles.picker}
                >
                  <Picker.Item label="Todas las ubicaciones" value="all" />
                  {uniqueLocations.map((loc) => (
                    <Picker.Item key={loc} label={loc} value={loc} />
                  ))}
                </Picker>
              </View>
            </View>
          </View>
        </View>

        {/* Estadísticas rápidas */}
        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{items.length}</Text>
            <Text style={styles.statLabel}>Total Items</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>
              {items.filter(item => item.cantidad <= 3).length}
            </Text>
            <Text style={styles.statLabel}>Stock Bajo</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>
              {items.filter(item => item.cantidad === 0).length}
            </Text>
            <Text style={styles.statLabel}>Agotados</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>
              {categorias.length}
            </Text>
            <Text style={styles.statLabel}>Categorías</Text>
          </View>
        </View>

        {/* Lista de Inventario */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Inventario de Mantenimiento ({filteredItems.length} artículos)
          </Text>

          {filteredItems.length === 0 ? (
            <View style={styles.emptyState}>
              <MaterialIcons name="handyman" size={48} color="#ccc" />
              <Text style={styles.emptyText}>No hay artículos en el inventario</Text>
              {hasMaintenancePermissions() && (
                <Text style={styles.emptySubtext}>
                  Presiona "Agregar al Inventario" para comenzar
                </Text>
              )}
            </View>
          ) : (
            filteredItems.map((item) => (
              <View key={item.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <MaterialIcons
                    name={getCategoryIcon(item.categoria)}
                    size={28}
                    color="#1976d2"
                  />
                  <View style={styles.itemInfo}>
                    <Text style={styles.itemName}>{item.nombre}</Text>
                    <Text style={styles.itemCategory}>{item.categoria}</Text>
                    <View style={styles.itemDetails}>
                      <Text style={styles.itemDetail}>📦 {item.ubicacion}</Text>
                      {item.numeroParte && item.numeroParte !== "N/A" && (
                        <Text style={styles.itemDetail}>🔢 {item.numeroParte}</Text>
                      )}
                      {item.proveedor && item.proveedor !== "No especificado" && (
                        <Text style={styles.itemDetail}>🏢 {item.proveedor}</Text>
                      )}
                    </View>
                  </View>
                  <Text style={[styles.itemQuantity, { color: getQuantityColor(item.cantidad) }]}>
                    {item.cantidad} unidades
                  </Text>
                </View>

                {hasMaintenancePermissions() && (
                  <View style={styles.cardActions}>
                    <TouchableOpacity
                      style={styles.quantityBtn}
                      onPress={() => handleQuickDecrement(item.id, item.cantidad)}
                    >
                      <MaterialIcons name="remove" size={20} color="#fff" />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.editBtn}
                      onPress={() => openEditModal(item)}
                    >
                      <MaterialIcons name="edit" size={18} color="#fff" />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.quantityBtn}
                      onPress={() => handleQuickIncrement(item.id, item.cantidad)}
                    >
                      <MaterialIcons name="add" size={20} color="#fff" />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.deleteBtn}
                      onPress={() => handleDelete(item.id)}
                    >
                      <MaterialIcons name="delete" size={18} color="#fff" />
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ))
          )}
        </View>

        {/* Modal de Edición - Solo para mantenimiento */}
        {hasMaintenancePermissions() && (
          <Modal
            animationType="slide"
            transparent={true}
            visible={editModalVisible}
            onRequestClose={() => setEditModalVisible(false)}
          >
            <View style={styles.modalOverlay}>
              <View style={styles.modalContent}>
                <Text style={styles.modalTitle}>Editar Artículo</Text>
                <Text style={styles.modalItemName}>{editingItem?.nombre}</Text>
                <Text style={styles.modalItemCategory}>{editingItem?.categoria}</Text>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Cantidad</Text>
                  <TextInput
                    style={styles.modalInput}
                    placeholder="Nueva cantidad"
                    keyboardType="numeric"
                    value={editCantidad}
                    onChangeText={setEditCantidad}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Ubicación</Text>
                  <View style={styles.pickerWrapper}>
                    <Picker
                      selectedValue={editUbicacion}
                      onValueChange={setEditUbicacion}
                      style={styles.picker}
                    >
                      {ubicaciones.map((loc) => (
                        <Picker.Item key={loc} label={loc} value={loc} />
                      ))}
                    </Picker>
                  </View>
                </View>

                <View style={styles.modalButtons}>
                  <TouchableOpacity
                    style={[styles.modalBtn, styles.cancelBtn]}
                    onPress={() => setEditModalVisible(false)}
                  >
                    <Text style={styles.modalBtnText}>Cancelar</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.modalBtn, styles.confirmBtn]}
                    onPress={handleUpdate}
                  >
                    <Text style={styles.modalBtnText}>Actualizar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        )}

        {/* Información de permisos */}
        {!hasMaintenancePermissions() && (
          <View style={styles.infoSection}>
            <MaterialIcons name="info" size={24} color="#1976d2" />
            <Text style={styles.infoText}>
              Solo el personal de mantenimiento puede modificar el inventario técnico
            </Text>
          </View>
        )}
      </ScrollView>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  header: {
    backgroundColor: "#1976d2",
    padding: 20,
    paddingTop: 60,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    alignItems: 'center',
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
    marginTop: 8,
    textAlign: "center",
  },
  roleText: {
    fontSize: 12,
    color: "#bbdefb",
    fontWeight: '500',
    marginTop: 4,
  },
  section: {
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    marginHorizontal: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 16,
    color: "#1976d2",
  },
  formRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  inputGroup: {
    flex: 1,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    backgroundColor: "#fafafa",
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  pickerWrapper: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    backgroundColor: "#fafafa",
    overflow: "hidden",
  },
  picker: {
    width: "100%",
  },
  btnAdd: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: "#1976d2",
    padding: 14,
    borderRadius: 8,
    marginTop: 6,
    gap: 8,
  },
  btnText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 16,
  },

  // Estadísticas
  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginHorizontal: 16,
    marginBottom: 16,
  },
  statItem: {
    backgroundColor: "#fff",
    padding: 12,
    borderRadius: 8,
    alignItems: "center",
    flex: 1,
    marginHorizontal: 4,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  statNumber: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#1976d2",
  },
  statLabel: {
    fontSize: 12,
    color: "#666",
    marginTop: 4,
  },

  // Tarjetas de items
  card: {
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 8,
    marginBottom: 8,
    borderLeftWidth: 4,
    borderLeftColor: "#1976d2",
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  itemInfo: {
    flex: 1,
    marginLeft: 12,
  },
  itemName: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#1a237e"
  },
  itemCategory: {
    color: "#1976d2",
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  itemDetails: {
    marginTop: 6,
  },
  itemDetail: {
    fontSize: 12,
    color: "#666",
    marginBottom: 2,
  },
  itemQuantity: {
    fontSize: 16,
    fontWeight: "bold",
    textAlign: 'right',
  },
  cardActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#f0f0f0",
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

  // Estados vacíos
  emptyState: {
    alignItems: "center",
    padding: 40,
  },
  emptyText: {
    textAlign: "center",
    color: "#777",
    marginTop: 12,
    fontSize: 16,
    fontWeight: '500',
  },
  emptySubtext: {
    textAlign: "center",
    color: "#999",
    marginTop: 4,
    fontSize: 14,
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContent: {
    backgroundColor: "#fff",
    padding: 20,
    borderRadius: 12,
    width: "100%",
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 8,
    color: "#1976d2",
    textAlign: "center",
  },
  modalItemName: {
    fontSize: 16,
    textAlign: "center",
    color: "#333",
    fontWeight: '500',
  },
  modalItemCategory: {
    fontSize: 14,
    textAlign: "center",
    color: "#666",
    marginBottom: 20,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    textAlign: "center",
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 16,
  },
  modalBtn: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    marginHorizontal: 6,
  },
  cancelBtn: {
    backgroundColor: "#757575",
  },
  confirmBtn: {
    backgroundColor: "#1976d2",
  },
  modalBtnText: {
    color: "#fff",
    fontWeight: "bold",
    textAlign: "center",
  },

  // Sección de información
  infoSection: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e3f2fd',
    padding: 16,
    margin: 16,
    borderRadius: 8,
    gap: 12,
  },
  infoText: {
    flex: 1,
    color: '#1976d2',
    fontSize: 14,
    fontWeight: '500',
  },
});