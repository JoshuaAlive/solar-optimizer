import { Outlet, Link } from 'react-router-dom';

export default function AuthLayout() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-solar-400">
            ☀️ Solar Optimizer
          </h1>
          <p className="text-gray-500 mt-1 text-sm">
            AI-Powered Home Energy Management
          </p>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <Outlet />
        </div>
        <p className="text-center text-gray-600 text-xs mt-4">
          &copy; {new Date().getFullYear()} Solar Optimizer Project
        </p>
      </div>
    </div>
  );
}
