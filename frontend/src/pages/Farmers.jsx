import React, { useState, useEffect } from 'react';
import { getApiBase } from '../utils/api';
import './Farmers.css';

function Farmers() {
  const [farmers, setFarmers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState(null);

  // Modal State: null = closed, 'register' = add new, 'edit' = edit farmer, 'view' = view details, 'delete' = confirm delete
  const [modalType, setModalType] = useState(null);
  const [currentFarmer, setCurrentFarmer] = useState(null);
  const [viewLoading, setViewLoading] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    farmerName: '',
    gender: '',
    villageStreet: '',
    mandal: '',
    district: '',
    pincode: '',
    phoneNumber: '',
    state: '',
    language: '',
    latitude: '',
    longitude: '',
  });

  const [formErrors, setFormErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const extractApiError = (data, fallbackMessage) => {
    if (data && typeof data === 'object') {
      if (typeof data.detail === 'string') return data.detail;
      if (Array.isArray(data.detail) && data.detail.length > 0) {
        return data.detail.map((item) => item.msg || String(item)).join(', ');
      }
      if (data.message || data.error) return data.message || data.error;
    }
    return fallbackMessage;
  };

  const fetchFarmers = async (showSuccessToast = false) => {
    setLoading(true);
    try {
      const apiBase = getApiBase();
      const token = localStorage.getItem('farmcall_token');
      const response = await fetch(`${apiBase}/farmers/`, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const data = await response.json();
      if (response.ok) {
        const list = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
        setFarmers(list);
        if (showSuccessToast) {
          showFeedback('success', `Loaded ${list.length} registered farmer${list.length === 1 ? '' : 's'}.`);
        }
      } else {
        showFeedback('error', extractApiError(data, 'Failed to fetch farmers list.'));
      }
    } catch (err) {
      console.error('Error fetching farmers:', err);
      showFeedback('error', 'Error connecting to server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFarmers();
  }, []);

  const showFeedback = (type, text) => {
    setFeedbackMsg({ type, text });
    setTimeout(() => {
      setFeedbackMsg(null);
    }, 4000);
  };

  // Open Modal for Registering New Farmer
  const handleOpenRegisterModal = () => {
    setFormData({
      farmerName: '',
      gender: '',
      villageStreet: '',
      mandal: '',
      district: '',
      pincode: '',
      phoneNumber: '',
      state: '',
      language: '',
      latitude: '',
      longitude: '',
    });
    setFormErrors({});
    setCurrentFarmer(null);
    setModalType('register');
  };

  // Open Modal for Editing Farmer
  const handleOpenEditModal = (farmer) => {
    setCurrentFarmer(farmer);
    const rawPhone = farmer.phone_number || farmer.phoneNumber || '';
    setFormData({
      farmerName: farmer.farmer_name || farmer.farmerName || '',
      gender: farmer.gender || '',
      villageStreet: farmer.village_or_street || farmer.villageStreet || farmer.village || '',
      mandal: farmer.mandal_or_city || farmer.mandal || '',
      district: farmer.district || '',
      pincode: farmer.pincode || '',
      phoneNumber: String(rawPhone).replace(/^\+91/, '').replace(/\D/g, '').slice(0, 10),
      state: farmer.state || '',
      language: farmer.language || '',
      latitude:
        farmer.latitude !== null && farmer.latitude !== undefined
          ? String(farmer.latitude)
          : '',
      longitude:
        farmer.longitude !== null && farmer.longitude !== undefined
          ? String(farmer.longitude)
          : '',
    });
    setFormErrors({});
    setModalType('edit');
  };

  // Open Modal for Viewing Farmer Details from farmer_data
  const handleOpenViewModal = async (farmer) => {
    const farmerId = farmer?.id ?? farmer?._id;
    setCurrentFarmer(farmer);
    setModalType('view');
    if (!farmerId) return;

    setViewLoading(true);
    try {
      const apiBase = getApiBase();
      const token = localStorage.getItem('farmcall_token');
      const response = await fetch(`${apiBase}/farmers/${farmerId}`, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const data = await response.json();
      if (response.ok && data) {
        setCurrentFarmer(data);
      } else {
        showFeedback('error', extractApiError(data, 'Failed to load farmer details.'));
      }
    } catch (err) {
      console.error('Error fetching farmer details:', err);
    } finally {
      setViewLoading(false);
    }
  };

  // Open Modal for Confirming Delete
  const handleOpenDeleteModal = (farmer) => {
    setCurrentFarmer(farmer);
    setModalType('delete');
  };

  const handleCloseModal = () => {
    setModalType(null);
    setCurrentFarmer(null);
    setFormErrors({});
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    let finalValue = value;
    if (name === 'phoneNumber') {
      finalValue = value.replace(/\D/g, '').slice(0, 10);
    }
    setFormData((prev) => ({
      ...prev,
      [name]: finalValue,
    }));
    if (formErrors[name]) {
      setFormErrors((prev) => ({
        ...prev,
        [name]: null,
      }));
    }
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.farmerName.trim()) {
      errors.farmerName = 'Farmer Name is required.';
    } else if (formData.farmerName.trim().length < 2) {
      errors.farmerName = 'Farmer Name must be at least 2 characters.';
    }

    if (!formData.gender) {
      errors.gender = 'Please select a Gender.';
    }

    if (!formData.villageStreet.trim()) {
      errors.villageStreet = 'Village / Street is required.';
    } else if (formData.villageStreet.trim().length < 2) {
      errors.villageStreet = 'Village / Street must be at least 2 characters.';
    }

    if (!formData.mandal.trim()) {
      errors.mandal = 'Mandal is required.';
    } else if (formData.mandal.trim().length < 2) {
      errors.mandal = 'Mandal must be at least 2 characters.';
    }

    if (!formData.district.trim()) {
      errors.district = 'District is required.';
    } else if (formData.district.trim().length < 2) {
      errors.district = 'District must be at least 2 characters.';
    }

    const pincodeClean = formData.pincode ? String(formData.pincode).trim() : '';
    if (!pincodeClean) {
      errors.pincode = 'Pincode is required.';
    } else if (!/^\d{6}$/.test(pincodeClean)) {
      errors.pincode = 'Pincode must be a 6-digit number.';
    }

    const phoneClean = formData.phoneNumber ? formData.phoneNumber.replace(/\D/g, '') : '';
    if (!phoneClean) {
      errors.phoneNumber = 'Phone Number is required.';
    } else if (phoneClean.length !== 10 || !/^[6-9]\d{9}$/.test(phoneClean)) {
      errors.phoneNumber = 'Enter a valid 10-digit phone number starting with 6-9.';
    }

    if (!formData.state) {
      errors.state = 'Please select a State.';
    }

    if (!formData.language) {
      errors.language = 'Please select a Language.';
    }

    const latRaw = String(formData.latitude ?? '').trim();
    const lonRaw = String(formData.longitude ?? '').trim();
    if (latRaw !== '' || lonRaw !== '') {
      if (latRaw === '') {
        errors.latitude = 'Enter latitude along with longitude.';
      } else {
        const latNum = Number(latRaw);
        if (!Number.isFinite(latNum) || latNum < -90 || latNum > 90) {
          errors.latitude = 'Latitude must be between -90 and 90.';
        }
      }

      if (lonRaw === '') {
        errors.longitude = 'Enter longitude along with latitude.';
      } else {
        const lonNum = Number(lonRaw);
        if (!Number.isFinite(lonNum) || lonNum < -180 || lonNum > 180) {
          errors.longitude = 'Longitude must be between -180 and 180.';
        }
      }
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Submit Handler for Create / Edit
  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      const apiBase = getApiBase();
      const token = localStorage.getItem('farmcall_token');

      const latRaw = String(formData.latitude ?? '').trim();
      const lonRaw = String(formData.longitude ?? '').trim();

      const payload = {
        farmer_name: formData.farmerName.trim(),
        gender: formData.gender,
        phone_number: formData.phoneNumber.trim(),
        language: formData.language,
        village_or_street: formData.villageStreet.trim(),
        mandal_or_city: formData.mandal.trim(),
        district: formData.district.trim(),
        state: formData.state,
        pincode: String(formData.pincode).trim(),
        ...(modalType === 'edit' && latRaw !== '' && lonRaw !== ''
          ? { latitude: Number(latRaw), longitude: Number(lonRaw) }
          : {}),
      };

      const farmerId = currentFarmer?.id ?? currentFarmer?._id;
      let url = `${apiBase}/farmers/register_farmer`;
      let method = 'POST';

      if (modalType === 'edit' && farmerId) {
        url = `${apiBase}/farmers/${farmerId}`;
        method = 'PUT';
      }

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (response.ok) {
        showFeedback(
          'success',
          modalType === 'edit' ? 'Farmer updated successfully!' : 'Farmer registered successfully!'
        );
        handleCloseModal();
        fetchFarmers();
      } else {
        showFeedback('error', extractApiError(data, 'Failed to save farmer details.'));
      }
    } catch (err) {
      console.error('Error submitting form:', err);
      showFeedback('error', 'Error connecting to server.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Confirm Delete Handler
  const handleConfirmDelete = async () => {
    const farmerId = currentFarmer?.id ?? currentFarmer?._id;
    if (!farmerId) return;
    setIsSubmitting(true);
    try {
      const apiBase = getApiBase();
      const token = localStorage.getItem('farmcall_token');
      const response = await fetch(`${apiBase}/farmers/${farmerId}`, {
        method: 'DELETE',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });

      const data = await response.json();

      if (response.ok) {
        showFeedback('success', 'Farmer deleted successfully!');
        handleCloseModal();
        fetchFarmers();
      } else {
        showFeedback('error', extractApiError(data, 'Failed to delete farmer.'));
      }
    } catch (err) {
      console.error('Error deleting farmer:', err);
      showFeedback('error', 'Error connecting to server.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filter Farmers based on search term
  const filteredFarmers = farmers.filter((f) => {
    const term = searchTerm.toLowerCase();
    const name = (f.farmer_name || f.farmerName || '').toLowerCase();
    const village = (f.village_or_street || f.village || f.villageStreet || '').toLowerCase();
    const phone = (f.phone_number || f.phoneNumber || '').toLowerCase();
    const district = (f.district || '').toLowerCase();
    return name.includes(term) || village.includes(term) || phone.includes(term) || district.includes(term);
  });

  return (
    <div className="farmers-page">
      {/* Toast Feedback Notification */}
      {feedbackMsg && (
        <div className={`feedback-toast ${feedbackMsg.type}`}>
          <span>{feedbackMsg.type === 'success' ? '✓' : '✕'}</span>
          {feedbackMsg.text}
        </div>
      )}

      <div className="farmers-card">
        {/* Header section with View Farmers & Register Farmer Buttons */}
        <div className="farmers-header">
          <div>
            <h1 className="farmers-title">Farmer Management</h1>
            <p className="farmers-subtitle">
              Manage registered farmers, edit details, or add new farmer profiles.
            </p>
          </div>
          <div className="farmers-header-actions">
            <button
              className="view-farmers-btn"
              onClick={() => fetchFarmers(true)}
              disabled={loading}
            >
              <span className="btn-icon">👁️</span> {loading ? 'Loading...' : 'View Farmers'}
            </button>
            <button className="register-farmer-btn" onClick={handleOpenRegisterModal}>
              <span className="btn-icon">+</span> Register Farmer
            </button>
          </div>
        </div>

        {/* Search Bar & Stats */}
        <div className="farmers-controls">
          <div className="search-box">
            <span className="search-icon">🔍</span>
            <input
              type="text"
              placeholder="Search by name, village, district or phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="farmer-count-badge">
            Total Farmers: <strong>{farmers.length}</strong>
          </div>
        </div>

        {/* Table Container */}
        {loading ? (
          <div className="table-loading">
            <div className="spinner"></div>
            <p>Loading farmers data...</p>
          </div>
        ) : filteredFarmers.length === 0 ? (
          <div className="empty-table-state">
            <p className="empty-title">No Farmers Found</p>
            <p className="empty-subtitle">
              {searchTerm ? 'No farmer records match your search filter.' : 'You haven’t registered any farmers yet.'}
            </p>
            {!searchTerm && (
              <button className="register-farmer-btn" onClick={handleOpenRegisterModal}>
                + Register First Farmer
              </button>
            )}
          </div>
        ) : (
          <div className="table-wrapper">
            <table className="farmers-table">
              <thead>
                <tr>
                  <th>Farmer Name</th>
                  <th>Gender</th>
                  <th>Village / Street</th>
                  <th>Mandal</th>
                  <th>District</th>
                  <th>Pincode</th>
                  <th>Phone Number</th>
                  <th>State</th>
                  <th>Latitude</th>
                  <th>Longitude</th>
                  <th>Language</th>
                  <th className="actions-header">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredFarmers.map((f) => (
                  <tr key={f.id ?? f._id}>
                    <td className="font-semibold">{f.farmer_name || f.farmerName || 'N/A'}</td>
                    <td>{f.gender || 'N/A'}</td>
                    <td>{f.village_or_street || f.village || f.villageStreet || 'N/A'}</td>
                    <td>{f.mandal_or_city || f.mandal || 'N/A'}</td>
                    <td>{f.district || 'N/A'}</td>
                    <td>{f.pincode || 'N/A'}</td>
                    <td>{f.phone_number || f.phoneNumber || 'N/A'}</td>
                    <td>{f.state || 'N/A'}</td>
                    <td>{f.latitude !== null && f.latitude !== undefined ? f.latitude : 'Not set'}</td>
                    <td>{f.longitude !== null && f.longitude !== undefined ? f.longitude : 'Not set'}</td>
                    <td>
                      <span className="lang-badge">{f.language || 'English'}</span>
                    </td>
                    <td className="actions-cell">
                      <button
                        className="action-btn view-btn"
                        onClick={() => handleOpenViewModal(f)}
                        title="View Farmer"
                      >
                        👁️ View
                      </button>
                      <button
                        className="action-btn edit-btn"
                        onClick={() => handleOpenEditModal(f)}
                        title="Edit Farmer"
                      >
                        ✏️ Edit
                      </button>
                      <button
                        className="action-btn delete-btn"
                        onClick={() => handleOpenDeleteModal(f)}
                        title="Delete Farmer"
                      >
                        🗑️ Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal for Registering or Editing Farmer */}
      {(modalType === 'register' || modalType === 'edit') && (
        <div className="modal-overlay" onClick={handleCloseModal}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{modalType === 'edit' ? 'Edit Farmer Details' : 'Register New Farmer'}</h2>
              <button className="close-modal-btn" onClick={handleCloseModal}>✕</button>
            </div>

            <form onSubmit={handleFormSubmit} className="modal-form" noValidate>
              <div className="form-grid">
                {/* Farmer Name */}
                <div className={`form-field ${formErrors.farmerName ? 'has-error' : ''}`}>
                  <label>Farmer Name <span className="required">*</span></label>
                  <input
                    type="text"
                    name="farmerName"
                    placeholder="e.g. Ramesh Kumar"
                    value={formData.farmerName}
                    onChange={handleInputChange}
                  />
                  {formErrors.farmerName && <span className="error-text">{formErrors.farmerName}</span>}
                </div>

                {/* Gender */}
                <div className={`form-field ${formErrors.gender ? 'has-error' : ''}`}>
                  <label>Gender <span className="required">*</span></label>
                  <select name="gender" value={formData.gender} onChange={handleInputChange}>
                    <option value="" disabled>Select Gender</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                  {formErrors.gender && <span className="error-text">{formErrors.gender}</span>}
                </div>

                {/* Village / Street */}
                <div className={`form-field ${formErrors.villageStreet ? 'has-error' : ''}`}>
                  <label>Village / Street <span className="required">*</span></label>
                  <input
                    type="text"
                    name="villageStreet"
                    placeholder="e.g. Singarapuram"
                    value={formData.villageStreet}
                    onChange={handleInputChange}
                  />
                  {formErrors.villageStreet && <span className="error-text">{formErrors.villageStreet}</span>}
                </div>

                {/* Mandal */}
                <div className={`form-field ${formErrors.mandal ? 'has-error' : ''}`}>
                  <label>Mandal <span className="required">*</span></label>
                  <input
                    type="text"
                    name="mandal"
                    placeholder="e.g. Kuppam"
                    value={formData.mandal}
                    onChange={handleInputChange}
                  />
                  {formErrors.mandal && <span className="error-text">{formErrors.mandal}</span>}
                </div>

                {/* District */}
                <div className={`form-field ${formErrors.district ? 'has-error' : ''}`}>
                  <label>District <span className="required">*</span></label>
                  <input
                    type="text"
                    name="district"
                    placeholder="e.g. Chittoor"
                    value={formData.district}
                    onChange={handleInputChange}
                  />
                  {formErrors.district && <span className="error-text">{formErrors.district}</span>}
                </div>

                {/* Pincode */}
                <div className={`form-field ${formErrors.pincode ? 'has-error' : ''}`}>
                  <label>Pincode <span className="required">*</span></label>
                  <input
                    type="number"
                    name="pincode"
                    placeholder="e.g. 517425"
                    value={formData.pincode}
                    onChange={handleInputChange}
                  />
                  {formErrors.pincode && <span className="error-text">{formErrors.pincode}</span>}
                </div>

                {/* Phone Number */}
                <div className={`form-field ${formErrors.phoneNumber ? 'has-error' : ''}`}>
                  <label>Phone Number <span className="required">*</span></label>
                  <input
                    type="tel"
                    name="phoneNumber"
                    placeholder="e.g. 9876543210"
                    maxLength={10}
                    value={formData.phoneNumber}
                    onChange={handleInputChange}
                  />
                  {formErrors.phoneNumber && <span className="error-text">{formErrors.phoneNumber}</span>}
                </div>

                {/* State */}
                <div className={`form-field ${formErrors.state ? 'has-error' : ''}`}>
                  <label>State <span className="required">*</span></label>
                  <select name="state" value={formData.state} onChange={handleInputChange}>
                    <option value="" disabled>Select State</option>
                    <option value="Andhra Pradesh">Andhra Pradesh</option>
                    <option value="Telangana">Telangana</option>
                    <option value="Tamil Nadu">Tamil Nadu</option>
                    <option value="Karnataka">Karnataka</option>
                    <option value="Kerala">Kerala</option>
                    <option value="Maharashtra">Maharashtra</option>
                    <option value="Gujarat">Gujarat</option>
                    <option value="Madhya Pradesh">Madhya Pradesh</option>
                    <option value="Uttar Pradesh">Uttar Pradesh</option>
                    <option value="Rajasthan">Rajasthan</option>
                    <option value="Punjab">Punjab</option>
                    <option value="Haryana">Haryana</option>
                    <option value="Bihar">Bihar</option>
                    <option value="West Bengal">West Bengal</option>
                    <option value="Odisha">Odisha</option>
                  </select>
                  {formErrors.state && <span className="error-text">{formErrors.state}</span>}
                </div>

                {/* Language */}
                <div className={`form-field ${formErrors.language ? 'has-error' : ''}`}>
                  <label>Language <span className="required">*</span></label>
                  <select name="language" value={formData.language} onChange={handleInputChange}>
                    <option value="" disabled>Select Language</option>
                    <option value="Telugu">Telugu</option>
                    <option value="Tamil">Tamil</option>
                    <option value="English">English</option>
                    <option value="Hindi">Hindi</option>
                    <option value="Kannada">Kannada</option>
                    <option value="Malayalam">Malayalam</option>
                  </select>
                  {formErrors.language && <span className="error-text">{formErrors.language}</span>}
                </div>

                {modalType === 'edit' && (
                  <>
                    <div className={`form-field ${formErrors.latitude ? 'has-error' : ''}`}>
                      <label>Latitude</label>
                      <input
                        type="number"
                        step="any"
                        name="latitude"
                        placeholder="e.g. 18.7725"
                        value={formData.latitude}
                        onChange={handleInputChange}
                      />
                      {formErrors.latitude && <span className="error-text">{formErrors.latitude}</span>}
                    </div>

                    <div className={`form-field ${formErrors.longitude ? 'has-error' : ''}`}>
                      <label>Longitude</label>
                      <input
                        type="number"
                        step="any"
                        name="longitude"
                        placeholder="e.g. 84.4101"
                        value={formData.longitude}
                        onChange={handleInputChange}
                      />
                      {formErrors.longitude && <span className="error-text">{formErrors.longitude}</span>}
                    </div>
                  </>
                )}
              </div>

              <div className="modal-actions">
                <button type="button" className="cancel-btn" onClick={handleCloseModal}>
                  Cancel
                </button>
                <button type="submit" className="submit-btn" disabled={isSubmitting}>
                  {isSubmitting
                    ? 'Saving...'
                    : modalType === 'edit'
                    ? 'Update Farmer'
                    : 'Register Farmer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal for Viewing Farmer Details */}
      {modalType === 'view' && currentFarmer && (
        <div className="modal-overlay" onClick={handleCloseModal}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Farmer Details</h2>
              <button className="close-modal-btn" onClick={handleCloseModal}>✕</button>
            </div>

            {viewLoading ? (
              <div className="table-loading">
                <div className="spinner"></div>
                <p>Loading farmer details...</p>
              </div>
            ) : (
              <div className="view-details-grid">
                <div className="view-detail-item">
                  <span className="detail-label">Farmer Name</span>
                  <span className="detail-value">{currentFarmer.farmer_name || currentFarmer.farmerName || 'N/A'}</span>
                </div>
                <div className="view-detail-item">
                  <span className="detail-label">Gender</span>
                  <span className="detail-value">{currentFarmer.gender || 'N/A'}</span>
                </div>
                <div className="view-detail-item">
                  <span className="detail-label">Phone Number</span>
                  <span className="detail-value">{currentFarmer.phone_number || currentFarmer.phoneNumber || 'N/A'}</span>
                </div>
                <div className="view-detail-item">
                  <span className="detail-label">Language</span>
                  <span className="detail-value">{currentFarmer.language || 'N/A'}</span>
                </div>
                <div className="view-detail-item">
                  <span className="detail-label">Village / Street</span>
                  <span className="detail-value">{currentFarmer.village_or_street || currentFarmer.villageStreet || currentFarmer.village || 'N/A'}</span>
                </div>
                <div className="view-detail-item">
                  <span className="detail-label">Mandal / City</span>
                  <span className="detail-value">{currentFarmer.mandal_or_city || currentFarmer.mandal || 'N/A'}</span>
                </div>
                <div className="view-detail-item">
                  <span className="detail-label">District</span>
                  <span className="detail-value">{currentFarmer.district || 'N/A'}</span>
                </div>
                <div className="view-detail-item">
                  <span className="detail-label">State</span>
                  <span className="detail-value">{currentFarmer.state || 'N/A'}</span>
                </div>
                <div className="view-detail-item">
                  <span className="detail-label">Pincode</span>
                  <span className="detail-value">{currentFarmer.pincode || 'N/A'}</span>
                </div>
                <div className="view-detail-item">
                  <span className="detail-label">Coordinates (Lat, Lon)</span>
                  <span className="detail-value">
                    {currentFarmer.latitude != null && currentFarmer.longitude != null
                      ? `${currentFarmer.latitude}, ${currentFarmer.longitude}`
                      : 'Not resolved'}
                  </span>
                </div>
                <div className="view-detail-item">
                  <span className="detail-label">Registered On</span>
                  <span className="detail-value">
                    {currentFarmer.created_at
                      ? new Date(currentFarmer.created_at).toLocaleString()
                      : 'N/A'}
                  </span>
                </div>
              </div>
            )}

            <div className="modal-actions">
              <button type="button" className="cancel-btn" onClick={handleCloseModal}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal for Delete Confirmation */}
      {modalType === 'delete' && currentFarmer && (
        <div className="modal-overlay" onClick={handleCloseModal}>
          <div className="modal-card delete-card" onClick={(e) => e.stopPropagation()}>
            <div className="delete-icon">⚠️</div>
            <h2>Confirm Delete</h2>
            <p>
              Are you sure you want to delete farmer{' '}
              <strong>{currentFarmer.farmerName || currentFarmer.farmer_name || 'this farmer'}</strong>?
              This action cannot be undone.
            </p>
            <div className="modal-actions">
              <button className="cancel-btn" onClick={handleCloseModal}>
                Cancel
              </button>
              <button className="confirm-delete-btn" onClick={handleConfirmDelete} disabled={isSubmitting}>
                {isSubmitting ? 'Deleting...' : 'Delete Farmer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Farmers;
