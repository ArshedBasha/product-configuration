import React, { useState } from 'react';
import { X, Upload, Plus, Trash2, GripVertical, Image } from 'lucide-react';
 
interface Option {
  id: number;
  label: string;
  image: File | null;
  imagePreview: string | null;
}
 
interface ProductOptionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: {
    name: string;
    options: Option[];
    required: boolean;
  }) => void;
}
 
export const ProductOptionsModal: React.FC<ProductOptionsModalProps> = ({
  isOpen,
  onClose,
  onSave
}) => {
  const [optionName, setOptionName] = useState('');
  const [options, setOptions] = useState<Option[]>([
    { id: 1, label: '', image: null, imagePreview: null }
  ]);
  const [isRequired, setIsRequired] = useState(false);
 
  const handleImageUpload = (optionId: number, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setOptions(options.map(opt =>
          opt.id === optionId
            ? { ...opt, image: file, imagePreview: reader.result as string }
            : opt
        ));
      };
      reader.readAsDataURL(file);
    }
  };
 
  const removeImage = (optionId: number) => {
    setOptions(options.map(opt =>
      opt.id === optionId
        ? { ...opt, image: null, imagePreview: null }
        : opt
    ));
  };
 
  const addOption = () => {
    const newId = Math.max(...options.map(o => o.id)) + 1;
    setOptions([...options, { id: newId, label: '', image: null, imagePreview: null }]);
  };
 
  const removeOption = (optionId: number) => {
    if (options.length > 1) {
      setOptions(options.filter(opt => opt.id !== optionId));
    }
  };
 
  const updateOptionLabel = (optionId: number, label: string) => {
    setOptions(options.map(opt =>
      opt.id === optionId ? { ...opt, label } : opt
    ));
  };
 
  const handleSave = () => {
    const validOptions = options.filter(opt => opt.label.trim());
    if (optionName.trim() && validOptions.length > 0) {
      onSave({
        name: optionName,
        options: validOptions,
        required: isRequired
      });
      // Reset form
      setOptionName('');
      setOptions([{ id: 1, label: '', image: null, imagePreview: null }]);
      setIsRequired(false);
      onClose();
    }
  };
 
  if (!isOpen) return null;
 
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-semibold">Configure Radio Buttons</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X size={24} />
          </button>
        </div>
 
        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-180px)]">
          {/* Option Name */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Option Name
            </label>
            <input
              type="text"
              value={optionName}
              onChange={(e) => setOptionName(e.target.value)}
              placeholder="e.g., Size, Color, Custom Text"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <p className="mt-1 text-sm text-gray-500">
              This is the label customers will see
            </p>
          </div>
 
          {/* Options */}
          <div className="mb-6">
            <p className="text-sm font-medium text-gray-700 mb-4">
              Add the choices customers can select from:
            </p>
           
            <div className="space-y-3">
              {options.map((option, index) => (
                <div key={option.id} className="bg-gray-50 p-4 rounded-lg">
                  <div className="flex items-start gap-3">
                    <div className="flex items-center mt-2">
                      <GripVertical size={20} className="text-gray-400 cursor-move" />
                    </div>
                   
                    <div className="flex-1">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Option {index + 1}
                      </label>
                     
                      <div className="space-y-3">
                        {/* Text Input */}
                        <input
                          type="text"
                          value={option.label}
                          onChange={(e) => updateOptionLabel(option.id, e.target.value)}
                          placeholder="e.g., Small, Medium, Large"
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                       
                        {/* Image Upload Section */}
                        <div className="flex items-center gap-3">
                          {option.imagePreview ? (
                            <div className="relative">
                              <img
                                src={option.imagePreview}
                                alt={`Option ${index + 1}`}
                                className="w-20 h-20 object-cover rounded-lg border border-gray-300"
                              />
                              <button
                                onClick={() => removeImage(option.id)}
                                className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 transition-colors"
                              >
                                <X size={14} />
                              </button>
                            </div>
                          ) : (
                            <label className="cursor-pointer">
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => handleImageUpload(option.id, e)}
                                className="hidden"
                              />
                              <div className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors">
                                <Image size={20} className="text-gray-500" />
                                <span className="text-sm text-gray-600">Add Image</span>
                              </div>
                            </label>
                          )}
                         
                          {!option.imagePreview && (
                            <span className="text-sm text-gray-500">
                              Optional: Add an image for this option
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                   
                    {options.length > 1 && (
                      <button
                        onClick={() => removeOption(option.id)}
                        className="mt-2 text-red-500 hover:text-red-700 transition-colors"
                      >
                        <Trash2 size={20} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
 
            <button
              onClick={addOption}
              className="mt-4 flex items-center gap-2 text-blue-600 hover:text-blue-700 transition-colors"
            >
              <Plus size={20} />
              <span className="font-medium">Add Another Option</span>
            </button>
          </div>
 
          {/* Required Option */}
          <div className="mb-6">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={isRequired}
                onChange={(e) => setIsRequired(e.target.checked)}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <div>
                <span className="font-medium text-gray-700">Make this option required</span>
                <p className="text-sm text-gray-500">
                  Customers must fill this option before adding to cart
                </p>
              </div>
            </label>
          </div>
        </div>
 
        {/* Footer */}
        <div className="border-t px-6 py-4 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-700 hover:text-gray-900 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-6 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-700 transition-colors"
          >
            Save Option
          </button>
        </div>
      </div>
    </div>
  );
};
 